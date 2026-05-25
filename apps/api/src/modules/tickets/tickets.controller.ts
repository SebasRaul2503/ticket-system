import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TicketsService } from './tickets.service';
import { CommentsService } from './comments.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { ListTicketsQuery } from './dto/list-tickets.query';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { toCommentDto, toTicketDto } from './tickets.mapper';

@ApiTags('tickets')
@ApiBearerAuth('access-token')
@Controller('tickets')
export class TicketsController {
  constructor(
    private readonly tickets: TicketsService,
    private readonly comments: CommentsService,
  ) {}

  private actor(u: AuthenticatedUser): { userId: string; tenantId: string; permissions: string[] } {
    return { userId: u.userId, tenantId: u.tenantId, permissions: u.permissions };
  }

  @Post()
  @ApiOperation({ summary: 'Create a ticket within the current tenant' })
  async create(@Body() dto: CreateTicketDto, @CurrentUser() user: AuthenticatedUser) {
    const t = await this.tickets.create(dto, this.actor(user));
    return toTicketDto(t);
  }

  @Get()
  @ApiOperation({ summary: 'List/search tickets visible to the current user' })
  async list(@Query() query: ListTicketsQuery, @CurrentUser() user: AuthenticatedUser) {
    const result = await this.tickets.list(query, this.actor(user));
    return { ...result, items: result.items.map(toTicketDto) };
  }

  @Get(':id')
  async findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return toTicketDto(await this.tickets.findOneForActor(id, this.actor(user)));
  }

  @Patch(':id')
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTicketDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return toTicketDto(await this.tickets.update(id, dto, this.actor(user)));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.tickets.remove(id, this.actor(user));
  }

  // Comments nested under tickets
  @Get(':id/comments')
  async listComments(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const comments = await this.comments.listForTicket(id, this.actor(user));
    return comments.map(toCommentDto);
  }

  @Post(':id/comments')
  async createComment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return toCommentDto(await this.comments.create(id, dto, this.actor(user)));
  }

  @Delete('comments/:commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteComment(
    @Param('commentId', new ParseUUIDPipe()) commentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.comments.remove(commentId, this.actor(user));
  }
}
