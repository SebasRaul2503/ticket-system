import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  Permission,
  TicketPriority,
  TicketStatus,
  TicketType,
} from '@ticket-system/shared';

import { TicketsService, TicketsActor } from './tickets.service';
import { TicketEntity } from './entities/ticket.entity';
import { TicketCounterEntity } from './entities/ticket-counter.entity';
import { UsersService } from '../users/users.service';

function ticket(over: Partial<TicketEntity> = {}): TicketEntity {
  return {
    id: 'ticket-1',
    tenantId: 't1',
    number: 1,
    title: 'A',
    description: 'b',
    status: TicketStatus.OPEN,
    priority: TicketPriority.MEDIUM,
    type: TicketType.REQUEST,
    reporterId: 'reporter-1',
    assigneeId: null,
    reporter: { id: 'reporter-1' } as never,
    assignee: null,
    tags: [],
    dueDate: null,
    resolvedAt: null,
    closedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    version: 1,
    ...over,
  } as TicketEntity;
}

function actor(perms: Permission[], over: Partial<TicketsActor> = {}): TicketsActor {
  return { userId: 'user-1', tenantId: 't1', permissions: perms, ...over };
}

describe('TicketsService', () => {
  let service: TicketsService;
  let ticketsRepo: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    softDelete: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let qb: { where: jest.Mock; andWhere: jest.Mock; orderBy: jest.Mock; skip: jest.Mock; take: jest.Mock; getManyAndCount: jest.Mock };
  let users: { findById: jest.Mock; requireById: jest.Mock };

  beforeEach(async () => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    ticketsRepo = {
      findOne: jest.fn(),
      save: jest.fn(async (x) => x),
      create: jest.fn((x) => x as TicketEntity),
      softDelete: jest.fn(async () => ({ affected: 1 })),
      createQueryBuilder: jest.fn(() => qb),
    };
    users = {
      findById: jest.fn(),
      requireById: jest.fn(async (id, tenantId) => ({ id, tenantId } as never)),
    };
    const counterRepoMock = {
      createQueryBuilder: () => ({
        insert: () => ({
          values: () => ({ orIgnore: () => ({ execute: async () => undefined }) }),
        }),
        setLock: () => ({
          where: () => ({ getOne: async () => ({ tenantId: 't1', lastNumber: 0 }) }),
        }),
      }),
      save: jest.fn(async (x) => x),
    };
    const counterTx = { getRepository: () => counterRepoMock };
    const ds = {
      transaction: async (cb: (m: unknown) => unknown) => cb(counterTx),
    } as unknown as DataSource;

    const moduleRef = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: getRepositoryToken(TicketEntity), useValue: ticketsRepo },
        {
          provide: getRepositoryToken(TicketCounterEntity),
          useValue: {
            createQueryBuilder: () => ({
              insert: () => ({ values: () => ({ orIgnore: () => ({ execute: jest.fn() }) }) }),
            }),
            save: jest.fn(),
          },
        },
        { provide: DataSource, useValue: ds },
        { provide: UsersService, useValue: users },
      ],
    }).compile();
    service = moduleRef.get(TicketsService);
  });

  it('create requires ticket:create', async () => {
    await expect(
      service.create(
        { title: 'aaa', description: 'b' },
        actor([]),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('create allocates a per-tenant number and uses the actor as reporter', async () => {
    const t = await service.create(
      { title: 'A new ticket', description: 'something happened' },
      actor([Permission.TICKET_CREATE]),
    );
    expect(t.tenantId).toBe('t1');
    expect(t.number).toBe(1);
    expect(t.reporterId).toBe('user-1');
    expect(t.status).toBe(TicketStatus.OPEN);
  });

  it('findOneForActor 404s for cross-tenant requests', async () => {
    ticketsRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.findOneForActor('id', actor([Permission.TICKET_READ_ALL])),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('customer who is the reporter can read their own ticket', async () => {
    const t = ticket({ reporterId: 'user-1' });
    ticketsRepo.findOne.mockResolvedValueOnce(t);
    const out = await service.findOneForActor('ticket-1', actor([Permission.TICKET_READ_OWN]));
    expect(out.id).toBe(t.id);
  });

  it('customer not the reporter and not the assignee → 404 (no enumeration)', async () => {
    const t = ticket({ reporterId: 'someone-else', assigneeId: null });
    ticketsRepo.findOne.mockResolvedValueOnce(t);
    await expect(
      service.findOneForActor('ticket-1', actor([Permission.TICKET_READ_OWN])),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('update enforces status workflow', async () => {
    ticketsRepo.findOne.mockResolvedValueOnce(ticket({ status: TicketStatus.OPEN }));
    await expect(
      service.update(
        'ticket-1',
        { status: TicketStatus.CLOSED },
        actor([Permission.TICKET_READ_ALL, Permission.TICKET_UPDATE_ALL]),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('update applies status and stamps resolvedAt on RESOLVED', async () => {
    ticketsRepo.findOne.mockResolvedValueOnce(ticket({ status: TicketStatus.IN_PROGRESS }));
    const out = await service.update(
      'ticket-1',
      { status: TicketStatus.RESOLVED },
      actor([Permission.TICKET_READ_ALL, Permission.TICKET_UPDATE_ALL]),
    );
    expect(out.status).toBe(TicketStatus.RESOLVED);
    expect(out.resolvedAt).toBeInstanceOf(Date);
  });

  it('assignee-only updater cannot change priority of someone else’s ticket', async () => {
    ticketsRepo.findOne.mockResolvedValueOnce(ticket({ assigneeId: 'someone-else' }));
    await expect(
      service.update(
        'ticket-1',
        { priority: TicketPriority.URGENT },
        actor([Permission.TICKET_READ_ALL, Permission.TICKET_UPDATE_ASSIGNED]),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('changing assignee requires ticket:assign', async () => {
    ticketsRepo.findOne.mockResolvedValueOnce(ticket({ assigneeId: 'user-1' }));
    users.findById.mockResolvedValueOnce({ id: 'newone' });
    await expect(
      service.update(
        'ticket-1',
        { assigneeId: 'newone' },
        actor([Permission.TICKET_READ_ALL, Permission.TICKET_UPDATE_ASSIGNED]),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('remove requires ticket:delete', async () => {
    await expect(service.remove('id', actor([]))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('list enforces tenant filter', async () => {
    await service.list(
      {
        page: 1,
        pageSize: 20,
        sortBy: 'createdAt',
        sortOrder: 'DESC',
      } as never,
      actor([Permission.TICKET_READ_ALL]),
    );
    expect(qb.where).toHaveBeenCalledWith(
      't.tenant_id = :tenantId',
      expect.objectContaining({ tenantId: 't1' }),
    );
  });

  it('list with no read perms returns empty (no DB call)', async () => {
    const out = await service.list(
      { page: 1, pageSize: 20, sortBy: 'createdAt', sortOrder: 'DESC' } as never,
      actor([Permission.TICKET_CREATE]),
    );
    expect(out.items).toEqual([]);
    expect(out.total).toBe(0);
  });
});
