import type { ISODateString, UUID } from './common.types';
import type { PublicUser } from './user.types';

export interface Comment {
  id: UUID;
  ticketId: UUID;
  author: PublicUser;
  body: string;
  isInternal: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface CreateCommentRequest {
  body: string;
  isInternal?: boolean;
}
