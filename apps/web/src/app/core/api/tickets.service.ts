import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type {
  Comment,
  CreateCommentRequest,
  CreateTicketRequest,
  PaginatedResponse,
  Ticket,
  TicketFilters,
  UpdateTicketRequest,
} from '@ticket-system/shared';
import { API_CONFIG } from './api.config';

export interface ListTicketsQuery extends TicketFilters {
  page?: number;
  pageSize?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'priority' | 'status' | 'number';
  sortOrder?: 'ASC' | 'DESC';
}

@Injectable({ providedIn: 'root' })
export class TicketsApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(API_CONFIG);

  list(query: ListTicketsQuery = {}): Promise<PaginatedResponse<Ticket>> {
    let params = new HttpParams();
    if (query.status?.length) params = params.set('status', query.status.join(','));
    if (query.priority?.length) params = params.set('priority', query.priority.join(','));
    if (query.type?.length) params = params.set('type', query.type.join(','));
    if (query.assigneeId) params = params.set('assigneeId', query.assigneeId);
    if (query.reporterId) params = params.set('reporterId', query.reporterId);
    if (query.search) params = params.set('search', query.search);
    if (query.page) params = params.set('page', String(query.page));
    if (query.pageSize) params = params.set('pageSize', String(query.pageSize));
    if (query.sortBy) params = params.set('sortBy', query.sortBy);
    if (query.sortOrder) params = params.set('sortOrder', query.sortOrder);
    return firstValueFrom(
      this.http.get<PaginatedResponse<Ticket>>(`${this.config.baseUrl}/tickets`, { params }),
    );
  }

  get(id: string): Promise<Ticket> {
    return firstValueFrom(this.http.get<Ticket>(`${this.config.baseUrl}/tickets/${id}`));
  }

  create(req: CreateTicketRequest): Promise<Ticket> {
    return firstValueFrom(this.http.post<Ticket>(`${this.config.baseUrl}/tickets`, req));
  }

  update(id: string, req: UpdateTicketRequest): Promise<Ticket> {
    return firstValueFrom(this.http.patch<Ticket>(`${this.config.baseUrl}/tickets/${id}`, req));
  }

  remove(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.config.baseUrl}/tickets/${id}`));
  }

  listComments(ticketId: string): Promise<Comment[]> {
    return firstValueFrom(
      this.http.get<Comment[]>(`${this.config.baseUrl}/tickets/${ticketId}/comments`),
    );
  }

  addComment(ticketId: string, req: CreateCommentRequest): Promise<Comment> {
    return firstValueFrom(
      this.http.post<Comment>(`${this.config.baseUrl}/tickets/${ticketId}/comments`, req),
    );
  }
}
