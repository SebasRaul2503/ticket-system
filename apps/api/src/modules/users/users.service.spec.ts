import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { UserEntity } from './entities/user.entity';
import { RoleEntity } from '../roles/entities/role.entity';

describe('UsersService', () => {
  let service: UsersService;
  const repo = {
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    Object.values(repo).forEach((fn) => fn.mockReset && fn.mockReset());
    const moduleRef = await Test.createTestingModule({
      providers: [UsersService, { provide: getRepositoryToken(UserEntity), useValue: repo }],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('creates a user with normalised email', async () => {
    repo.findOne.mockResolvedValueOnce(null);
    repo.create.mockImplementation((u) => u);
    repo.save.mockImplementation(async (u) => ({ id: 'u1', ...u }));
    const roles = [{ id: 'r1' } as RoleEntity];

    const out = await service.create({
      tenantId: 't1',
      email: '  Foo@Bar.COM  ',
      passwordHash: 'hash',
      firstName: 'Foo',
      lastName: 'Bar',
      roles,
    });

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'foo@bar.com', tenantId: 't1', roles }),
    );
    expect(out.id).toBe('u1');
  });

  it('rejects duplicate user emails per tenant', async () => {
    repo.findOne.mockResolvedValueOnce({ id: 'existing' });
    await expect(
      service.create({
        tenantId: 't1',
        email: 'foo@bar.com',
        passwordHash: 'h',
        firstName: 'F',
        lastName: 'B',
        roles: [],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('throws NotFoundException if user not in tenant', async () => {
    repo.findOne.mockResolvedValueOnce(null);
    await expect(service.requireById('u-x', 't-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('finds by email scoped to tenant (lowercased)', async () => {
    repo.findOne.mockResolvedValueOnce({ id: 'u1' });
    await service.findByEmailInTenant('t1', 'X@Y.COM');
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { tenantId: 't1', email: 'x@y.com' },
      relations: { roles: true },
    });
  });
});
