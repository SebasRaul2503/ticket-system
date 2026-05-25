import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TicketEntity } from './entities/ticket.entity';
import { TicketCounterEntity } from './entities/ticket-counter.entity';
import { CommentEntity } from './entities/comment.entity';
import { TicketsService } from './tickets.service';
import { CommentsService } from './comments.service';
import { TicketsController } from './tickets.controller';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TicketEntity, TicketCounterEntity, CommentEntity]),
    UsersModule,
  ],
  controllers: [TicketsController],
  providers: [TicketsService, CommentsService],
  exports: [TicketsService, CommentsService],
})
export class TicketsModule {}
