import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity';
import { RoleEntity } from '../roles/entities/role.entity';

export interface CreateUserInput {
  tenantId: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  roles: RoleEntity[];
  isActive?: boolean;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
  ) {}

  async findByEmailInTenant(tenantId: string, email: string): Promise<UserEntity | null> {
    return this.usersRepo.findOne({
      where: { tenantId, email: email.toLowerCase() },
      relations: { roles: true },
    });
  }

  async findById(id: string, tenantId: string): Promise<UserEntity | null> {
    return this.usersRepo.findOne({
      where: { id, tenantId },
      relations: { roles: true },
    });
  }

  async requireById(id: string, tenantId: string): Promise<UserEntity> {
    const user = await this.findById(id, tenantId);
    if (!user) throw new NotFoundException(`User ${id} not found in tenant`);
    return user;
  }

  async create(input: CreateUserInput): Promise<UserEntity> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({ where: { tenantId: input.tenantId, email } });
    if (existing) {
      throw new ConflictException(`A user with email "${email}" already exists in this tenant.`);
    }
    const user = this.usersRepo.create({
      tenantId: input.tenantId,
      email,
      passwordHash: input.passwordHash,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      isActive: input.isActive ?? true,
      roles: input.roles,
    });
    return this.usersRepo.save(user);
  }

  async touchLastLogin(userId: string): Promise<void> {
    await this.usersRepo.update({ id: userId }, { lastLoginAt: new Date() });
  }

  async listForTenant(
    tenantId: string,
    { page = 1, pageSize = 20 }: { page?: number; pageSize?: number } = {},
  ): Promise<{ items: UserEntity[]; total: number }> {
    const [items, total] = await this.usersRepo.findAndCount({
      where: { tenantId },
      relations: { roles: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total };
  }
}
