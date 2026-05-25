import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';
import {
  Permission,
  TicketPriority,
  TicketStatus,
  TicketType,
} from '@ticket-system/shared';

import { TicketEntity } from './entities/ticket.entity';
import { TicketCounterEntity } from './entities/ticket-counter.entity';
import { UserEntity } from '../users/entities/user.entity';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { ListTicketsQuery } from './dto/list-tickets.query';
import { canTransition, allowedTransitionsFrom } from './ticket-workflow';
import { UsersService } from '../users/users.service';

export interface TicketsActor {
  userId: string;
  tenantId: string;
  permissions: string[];
}

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(TicketEntity)
    private readonly ticketsRepo: Repository<TicketEntity>,
    @InjectRepository(TicketCounterEntity)
    private readonly countersRepo: Repository<TicketCounterEntity>,
    private readonly dataSource: DataSource,
    private readonly users: UsersService,
  ) {}

  private has(perm: Permission, actor: TicketsActor): boolean {
    return actor.permissions.includes(perm);
  }

  /** Next per-tenant sequential number, allocated with row-level locking. */
  private async nextNumber(tenantId: string): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(TicketCounterEntity);
      await repo
        .createQueryBuilder()
        .insert()
        .values({ tenantId, lastNumber: 0 })
        .orIgnore()
        .execute();
      const row = await manager
        .getRepository(TicketCounterEntity)
        .createQueryBuilder('c')
        .setLock('pessimistic_write')
        .where('c.tenant_id = :tenantId', { tenantId })
        .getOne();
      if (!row) {
        throw new Error('ticket counter row missing after upsert');
      }
      row.lastNumber += 1;
      await repo.save(row);
      return row.lastNumber;
    });
  }

  async create(dto: CreateTicketDto, actor: TicketsActor): Promise<TicketEntity> {
    if (!this.has(Permission.TICKET_CREATE, actor)) {
      throw new ForbiddenException('Missing ticket:create permission');
    }

    let assignee: UserEntity | null = null;
    if (dto.assigneeId) {
      assignee = await this.users.findById(dto.assigneeId, actor.tenantId);
      if (!assignee) throw new BadRequestException('assigneeId does not belong to your tenant');
    }
    const reporter = await this.users.requireById(actor.userId, actor.tenantId);

    const number = await this.nextNumber(actor.tenantId);

    const ticket = this.ticketsRepo.create({
      tenantId: actor.tenantId,
      number,
      title: dto.title,
      description: dto.description,
      priority: dto.priority ?? TicketPriority.MEDIUM,
      type: dto.type ?? TicketType.REQUEST,
      status: TicketStatus.OPEN,
      reporter,
      reporterId: reporter.id,
      assignee,
      assigneeId: assignee?.id ?? null,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      tags: dto.tags ?? [],
    });
    return this.ticketsRepo.save(ticket);
  }

  async findOneForActor(id: string, actor: TicketsActor): Promise<TicketEntity> {
    const ticket = await this.ticketsRepo.findOne({ where: { id, tenantId: actor.tenantId } });
    if (!ticket) throw new NotFoundException('Ticket not found');
    if (!this.canRead(ticket, actor)) {
      // Don't leak existence to unauthorised readers.
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  private canRead(ticket: TicketEntity, actor: TicketsActor): boolean {
    if (this.has(Permission.TICKET_READ_ALL, actor)) return true;
    if (
      this.has(Permission.TICKET_READ_ASSIGNED, actor) &&
      ticket.assigneeId === actor.userId
    ) {
      return true;
    }
    if (this.has(Permission.TICKET_READ_OWN, actor) && ticket.reporterId === actor.userId) {
      return true;
    }
    return false;
  }

  async list(
    query: ListTicketsQuery,
    actor: TicketsActor,
  ): Promise<{ items: TicketEntity[]; total: number; page: number; pageSize: number; totalPages: number }> {
    const qb = this.ticketsRepo
      .createQueryBuilder('t')
      .where('t.tenant_id = :tenantId', { tenantId: actor.tenantId });

    if (!this.has(Permission.TICKET_READ_ALL, actor)) {
      const visibility: string[] = [];
      const params: Record<string, unknown> = {};
      if (this.has(Permission.TICKET_READ_ASSIGNED, actor)) {
        visibility.push('t.assignee_id = :userId');
        params.userId = actor.userId;
      }
      if (this.has(Permission.TICKET_READ_OWN, actor)) {
        visibility.push('t.reporter_id = :userId');
        params.userId = actor.userId;
      }
      if (visibility.length === 0) {
        // No visibility at all → empty result.
        return { items: [], total: 0, page: query.page, pageSize: query.pageSize, totalPages: 0 };
      }
      qb.andWhere(new Brackets((b) => visibility.forEach((c) => b.orWhere(c, params))));
    }

    if (query.status?.length) qb.andWhere('t.status IN (:...status)', { status: query.status });
    if (query.priority?.length) qb.andWhere('t.priority IN (:...priority)', { priority: query.priority });
    if (query.type?.length) qb.andWhere('t.type IN (:...type)', { type: query.type });
    if (query.assigneeId) qb.andWhere('t.assignee_id = :assigneeId', { assigneeId: query.assigneeId });
    if (query.reporterId) qb.andWhere('t.reporter_id = :reporterId', { reporterId: query.reporterId });
    if (query.search) {
      qb.andWhere(
        new Brackets((b) =>
          b
            .where('t.title ILIKE :search')
            .orWhere('t.description ILIKE :search'),
        ),
        { search: `%${query.search}%` },
      );
    }

    qb.orderBy(`t.${query.sortBy}`, query.sortOrder)
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize);

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async update(id: string, dto: UpdateTicketDto, actor: TicketsActor): Promise<TicketEntity> {
    const ticket = await this.findOneForActor(id, actor);

    const isAssignee = ticket.assigneeId === actor.userId;
    const canUpdateAll = this.has(Permission.TICKET_UPDATE_ALL, actor);
    const canUpdateAssigned =
      this.has(Permission.TICKET_UPDATE_ASSIGNED, actor) && isAssignee;
    if (!canUpdateAll && !canUpdateAssigned) {
      throw new ForbiddenException('Missing ticket update permission');
    }

    if (dto.status && dto.status !== ticket.status) {
      if (!canTransition(ticket.status, dto.status)) {
        throw new BadRequestException(
          `Cannot transition from "${ticket.status}" to "${dto.status}". Allowed: ${allowedTransitionsFrom(
            ticket.status,
          ).join(', ') || '(none)'}`,
        );
      }
      ticket.status = dto.status;
      if (dto.status === TicketStatus.RESOLVED && !ticket.resolvedAt) {
        ticket.resolvedAt = new Date();
      }
      if (dto.status === TicketStatus.CLOSED && !ticket.closedAt) {
        ticket.closedAt = new Date();
      }
      if (dto.status === TicketStatus.OPEN || dto.status === TicketStatus.IN_PROGRESS) {
        ticket.resolvedAt = null;
        ticket.closedAt = null;
      }
    }

    if (dto.assigneeId !== undefined) {
      if (!this.has(Permission.TICKET_ASSIGN, actor)) {
        throw new ForbiddenException('Missing ticket:assign permission');
      }
      if (dto.assigneeId === null) {
        ticket.assignee = null;
        ticket.assigneeId = null;
      } else {
        const assignee = await this.users.findById(dto.assigneeId, actor.tenantId);
        if (!assignee) throw new BadRequestException('assigneeId does not belong to your tenant');
        ticket.assignee = assignee;
        ticket.assigneeId = assignee.id;
      }
    }

    if (dto.title !== undefined) ticket.title = dto.title;
    if (dto.description !== undefined) ticket.description = dto.description;
    if (dto.priority !== undefined) ticket.priority = dto.priority;
    if (dto.type !== undefined) ticket.type = dto.type;
    if (dto.tags !== undefined) ticket.tags = dto.tags;
    if (dto.dueDate !== undefined) ticket.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;

    return this.ticketsRepo.save(ticket);
  }

  async remove(id: string, actor: TicketsActor): Promise<void> {
    if (!this.has(Permission.TICKET_DELETE, actor)) {
      throw new ForbiddenException('Missing ticket:delete permission');
    }
    const result = await this.ticketsRepo.softDelete({ id, tenantId: actor.tenantId });
    if (!result.affected) throw new NotFoundException('Ticket not found');
  }
}
