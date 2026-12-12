import { Injectable } from '@nestjs/common';
import { Prisma, User as PrismaUser } from '@prisma/client';
import { Role, User } from '../../../domain/entities/user.entity';
import { UsernameTakenError } from '../../../domain/errors/username-taken.error';
import { CreateUserData, UserRepository } from '../../../domain/repositories/user.repository';
import { PrismaService } from '../prisma.service';

/** users.id is a PostgreSQL UUID; other strings would make Prisma throw instead of finding nothing. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Prisma error code for a unique constraint violation. */
const UNIQUE_VIOLATION = 'P2002';

/** Prisma adapter for the UserRepository port. Prisma types never leave this file. */
@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    if (!UUID_PATTERN.test(id)) {
      return null;
    }
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row ? toDomainUser(row) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { username } });
    return row ? toDomainUser(row) : null;
  }

  async create(data: CreateUserData): Promise<User> {
    try {
      const row = await this.prisma.user.create({
        data: { username: data.username, passwordHash: data.passwordHash, role: data.role },
      });
      return toDomainUser(row);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_VIOLATION
      ) {
        throw new UsernameTakenError(data.username);
      }
      throw error;
    }
  }
}

function toDomainUser(row: PrismaUser): User {
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    role: row.role === 'ADMIN' ? Role.ADMIN : Role.USER,
    balance: row.balance.toString(),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
