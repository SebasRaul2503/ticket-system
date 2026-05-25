import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Permission } from '@ticket-system/shared';
import { CommentsService } from './comments.service';
import { CommentEntity } from './entities/comment.entity';
import { TicketsService, TicketsActor } from './tickets.service';

function actor(perms: Permission[], over: Partial<TicketsActor> = {}): TicketsActor {
  return { userId: 'user-1', tenantId: 't1', permissions: perms, ...over };
}

describe('CommentsService', () => {
  let service: CommentsService;
  const commentsRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneOrFail: jest.fn(),
    create: jest.fn((c: Partial<CommentEntity>) => c as CommentEntity),
    save: jest.fn(async (c: CommentEntity) => ({ id: 'c1', ...c })),
    softDelete: jest.fn(async () => ({ affected: 1 })),
  };
  const tickets = {
    findOneForActor: jest.fn(),
  };

  beforeEach(async () => {
    Object.values(commentsRepo).forEach((fn) => (fn as jest.Mock).mockReset?.());
    commentsRepo.create.mockImplementation((c) => c as CommentEntity);
    commentsRepo.save.mockImplementation(async (c) => ({ id: 'c1', ...c }));
    commentsRepo.softDelete.mockResolvedValue({ affected: 1 });
    tickets.findOneForActor.mockReset();
    tickets.findOneForActor.mockResolvedValue({ id: 'ticket-1', tenantId: 't1' });

    const moduleRef = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: getRepositoryToken(CommentEntity), useValue: commentsRepo },
        { provide: TicketsService, useValue: tickets },
      ],
    }).compile();
    service = moduleRef.get(CommentsService);
  });

  it('listForTicket strips internal comments when actor lacks COMMENT_INTERNAL', async () => {
    commentsRepo.find.mockResolvedValueOnce([
      { id: 'a', isInternal: false },
      { id: 'b', isInternal: true },
    ]);
    const out = await service.listForTicket('ticket-1', actor([]));
    expect(out.map((c) => c.id)).toEqual(['a']);
  });

  it('listForTicket returns internal comments when actor has COMMENT_INTERNAL', async () => {
    commentsRepo.find.mockResolvedValueOnce([
      { id: 'a', isInternal: false },
      { id: 'b', isInternal: true },
    ]);
    const out = await service.listForTicket('ticket-1', actor([Permission.COMMENT_INTERNAL]));
    expect(out.map((c) => c.id).sort()).toEqual(['a', 'b']);
  });

  it('create requires comment:create', async () => {
    await expect(
      service.create('ticket-1', { body: 'hi' }, actor([])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('create internal requires comment:internal', async () => {
    await expect(
      service.create('ticket-1', { body: 'hi', isInternal: true }, actor([Permission.COMMENT_CREATE])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('create succeeds and reloads via findOneOrFail (eager author)', async () => {
    commentsRepo.findOneOrFail.mockResolvedValueOnce({
      id: 'c1', body: 'hi', isInternal: false, tenantId: 't1',
    } as CommentEntity);
    const out = await service.create('ticket-1', { body: 'hi' }, actor([Permission.COMMENT_CREATE]));
    expect(out.id).toBe('c1');
    expect(commentsRepo.save).toHaveBeenCalled();
    expect(commentsRepo.findOneOrFail).toHaveBeenCalled();
  });

  it('remove 404s on cross-tenant id', async () => {
    commentsRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.remove('c1', actor([Permission.COMMENT_DELETE_ANY])),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('remove rejects if only DELETE_OWN and comment is someone else', async () => {
    commentsRepo.findOne.mockResolvedValueOnce({ id: 'c1', authorId: 'other-user', tenantId: 't1' });
    await expect(
      service.remove('c1', actor([Permission.COMMENT_DELETE_OWN])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('remove allows DELETE_OWN on own comment', async () => {
    commentsRepo.findOne.mockResolvedValueOnce({ id: 'c1', authorId: 'user-1', tenantId: 't1' });
    await service.remove('c1', actor([Permission.COMMENT_DELETE_OWN]));
    expect(commentsRepo.softDelete).toHaveBeenCalledWith({ id: 'c1', tenantId: 't1' });
  });

  it('remove allows DELETE_ANY on any comment', async () => {
    commentsRepo.findOne.mockResolvedValueOnce({ id: 'c1', authorId: 'someone', tenantId: 't1' });
    await service.remove('c1', actor([Permission.COMMENT_DELETE_ANY]));
    expect(commentsRepo.softDelete).toHaveBeenCalled();
  });
});
