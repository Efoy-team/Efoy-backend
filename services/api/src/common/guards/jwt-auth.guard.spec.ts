import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AccountStatus, UserRole } from '@prisma/client';
import { JwtAuthGuard } from './jwt-auth.guard';

function contextFor(request: object): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const jwt = { verifyAsync: jest.fn() };
  const prisma = { user: { findUnique: jest.fn() } };
  let guard: JwtAuthGuard;

  const activeUser = {
    id: 'u1',
    email: 'abel@example.com',
    role: UserRole.PATIENT,
    status: AccountStatus.ACTIVE,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(false);
    guard = new JwtAuthGuard(reflector as never, jwt as never, prisma as never);
  });

  it('lets @Public routes through without checking anything', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    await expect(guard.canActivate(contextFor({ headers: {} }))).resolves.toBe(
      true,
    );
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it.each([
    ['no Authorization header', {}],
    ['a non-Bearer scheme', { authorization: 'Basic abc123' }],
    ['a Bearer header with no token', { authorization: 'Bearer' }],
  ])('rejects a request with %s', async (_label, headers) => {
    await expect(
      guard.canActivate(contextFor({ headers })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects an invalid or expired token', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer bad.token' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a valid token whose user no longer exists', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'ghost' });
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer good.token' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it.each([
    AccountStatus.SUSPENDED,
    AccountStatus.DISABLED,
    AccountStatus.PENDING,
  ])('rejects a valid token when the account is %s', async (status) => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'u1' });
    prisma.user.findUnique.mockResolvedValue({ ...activeUser, status });
    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer good.token' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the user to the request when the token and account are valid', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'u1' });
    prisma.user.findUnique.mockResolvedValue(activeUser);
    const request: { headers: object; user?: unknown } = {
      headers: { authorization: 'Bearer good.token' },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);

    expect(jwt.verifyAsync).toHaveBeenCalledWith('good.token');
    expect(request.user).toEqual({
      id: 'u1',
      email: 'abel@example.com',
      role: UserRole.PATIENT,
    });
  });

  it('uses the role stored in the database, not the one inside the token', async () => {
    // The token was issued when the user was a patient; the database now says therapist.
    jwt.verifyAsync.mockResolvedValue({ sub: 'u1', role: UserRole.PATIENT });
    prisma.user.findUnique.mockResolvedValue({
      ...activeUser,
      role: UserRole.THERAPIST,
    });
    const request: { headers: object; user?: { role: UserRole } } = {
      headers: { authorization: 'Bearer good.token' },
    };

    await guard.canActivate(contextFor(request));

    expect(request.user?.role).toBe(UserRole.THERAPIST);
  });
});
