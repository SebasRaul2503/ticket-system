import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Permission } from '@ticket-system/shared';
import { CommentEntity } from './entities/comment.entity';
import { TicketsService, TicketsActor } from './tickets.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(CommentEntity)
    private readonly commentsRepo: Repository<CommentEntity>,
    private readonly tickets: TicketsService,
  ) {}

  private has(perm: Permission, actor: TicketsActor): boolean {
    return actor.permissions.includes(perm);
  }

  async listForTicket(
    ticketId: string,
    actor: TicketsActor,
  ): Promise<CommentEntity[]> {
    // Will 404 if the actor cannot read the ticket; consistent with route auth.
    await this.tickets.findOneForActor(ticketId, actor);
    const all = await this.commentsRepo.find({
      where: { ticketId, tenantId: actor.tenantId },
      order: { createdAt: 'ASC' },
    });
    if (this.has(Permission.COMMENT_INTERNAL, actor)) return all;
    return all.filter((c) => !c.isInternal);
  }

  async create(
    ticketId: string,
    dto: CreateCommentDto,
    actor: TicketsActor,
  ): Promise<CommentEntity> {
    if (!this.has(Permission.COMMENT_CREATE, actor)) {
      throw new ForbiddenException('Missing comment:create permission');
    }
    const ticket = await this.tickets.findOneForActor(ticketId, actor);

    const isInternal = !!dto.isInternal;
    if (isInternal && !this.has(Permission.COMMENT_INTERNAL, actor)) {
      throw new ForbiddenException('Cannot post internal comments');
    }

    const comment = this.commentsRepo.create({
      tenantId: actor.tenantId,
      ticketId: ticket.id,
      authorId: actor.userId,
      author: { id: actor.userId } as never,
      body: dto.body,
      isInternal,
    });
    const saved = await this.commentsRepo.save(comment);
    // Reload to populate author eager relation
    return this.commentsRepo.findOneOrFail({ where: { id: saved.id, tenantId: actor.tenantId } });
  }

  async remove(commentId: string, actor: TicketsActor): Promise<void> {
    const comment = await this.commentsRepo.findOne({
      where: { id: commentId, tenantId: actor.tenantId },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    const canDeleteAny = this.has(Permission.COMMENT_DELETE_ANY, actor);
    const canDeleteOwn =
      this.has(Permission.COMMENT_DELETE_OWN, actor) && comment.authorId === actor.userId;
    if (!canDeleteAny && !canDeleteOwn) {
      throw new ForbiddenException('Cannot delete this comment');
    }
    await this.commentsRepo.softDelete({ id: comment.id, tenantId: actor.tenantId });
  }
}
