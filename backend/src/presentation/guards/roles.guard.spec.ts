import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from '../../application/auth/authenticated-user';
import { Role } from '../../domain/entities/user.entity';
import { Roles } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

class ProbeHandlers {
  @Roles(Role.ADMIN)
  adminOnly(): void {}

  open(): void {}
}

function contextFor(handler: keyof ProbeHandlers, user?: AuthenticatedUser): ExecutionContext {
  return {
    getHandler: () => ProbeHandlers.prototype[handler],
    getClass: () => ProbeHandlers,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

const admin: AuthenticatedUser = { id: '1', username: 'admin', role: Role.ADMIN };
const user: AuthenticatedUser = { id: '2', username: 'alice', role: Role.USER };

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows an ADMIN on an @Roles(ADMIN) handler [happy path]', () => {
    expect(guard.canActivate(contextFor('adminOnly', admin))).toBe(true);
  });

  it('rejects a USER on an @Roles(ADMIN) handler with 403 [unhappy path]', () => {
    expect(() => guard.canActivate(contextFor('adminOnly', user))).toThrow(ForbiddenException);
  });

  it('rejects a request with no authenticated user with 401 [unhappy path]', () => {
    expect(() => guard.canActivate(contextFor('adminOnly'))).toThrow(UnauthorizedException);
  });

  it('allows any caller on a handler without @Roles metadata [edge case]', () => {
    expect(guard.canActivate(contextFor('open', user))).toBe(true);
  });
});
