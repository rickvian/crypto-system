import { SetMetadata } from '@nestjs/common';
import { Role } from '../../domain/entities/user.entity';

export const ROLES_KEY = 'roles';

/** Restricts a handler or controller to the given roles. Use after JwtAuthGuard with RolesGuard. */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
