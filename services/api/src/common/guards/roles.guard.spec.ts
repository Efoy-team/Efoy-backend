import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

function contextFor(user?: { role: UserRole }): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  let guard: RolesGuard;

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new RolesGuard(reflector as never);
  });

  it.each([undefined, []])(
    'allows any authenticated user when the route lists no roles (%j)',
    (roles) => {
      reflector.getAllAndOverride.mockReturnValue(roles);
      expect(guard.canActivate(contextFor({ role: UserRole.PATIENT }))).toBe(
        true,
      );
    },
  );

  it('allows a user whose role is listed', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.THERAPIST]);
    expect(guard.canActivate(contextFor({ role: UserRole.THERAPIST }))).toBe(
      true,
    );
  });

  it('allows a user when several roles are listed and theirs is one of them', () => {
    reflector.getAllAndOverride.mockReturnValue([
      UserRole.PATIENT,
      UserRole.THERAPIST,
    ]);
    expect(guard.canActivate(contextFor({ role: UserRole.PATIENT }))).toBe(
      true,
    );
  });

  it('rejects a user whose role is not listed', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.THERAPIST]);
    expect(() =>
      guard.canActivate(contextFor({ role: UserRole.PATIENT })),
    ).toThrow(ForbiddenException);
  });

  it('does not treat ADMIN as a super-role', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.THERAPIST]);
    expect(() =>
      guard.canActivate(contextFor({ role: UserRole.ADMIN })),
    ).toThrow(ForbiddenException);
  });

  it('rejects when roles are required but no user is on the request', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.PATIENT]);
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      ForbiddenException,
    );
  });
});
