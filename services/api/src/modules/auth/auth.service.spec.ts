import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { AccountStatus, Prisma, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';

jest.mock('argon2', () => ({
  argon2id: 2,
  hash: jest.fn(async (plain: string) => `hashed:${plain}`),
  verify: jest.fn(
    async (hash: string, plain: string) => hash === `hashed:${plain}`,
  ),
}));

describe('AuthService', () => {
  const prisma = { user: { create: jest.fn(), findUnique: jest.fn() } };
  const jwt = { signAsync: jest.fn() };
  const config = { get: jest.fn() };
  let service: AuthService;

  const build = () =>
    new AuthService(prisma as never, jwt as never, config as never);

  beforeEach(() => {
    jest.clearAllMocks();
    jwt.signAsync.mockResolvedValue('signed.jwt.token');
    config.get.mockReturnValue(undefined);
    service = build();
  });

  describe('register', () => {
    const dto = {
      email: 'abel@example.com',
      password: 'Secret123',
      fullName: 'Abel T',
      role: UserRole.PATIENT,
    };
    const created = (role: UserRole) => ({
      id: 'u1',
      email: dto.email,
      role,
      status: AccountStatus.ACTIVE,
    });

    it('hashes the password with argon2id and never stores the plain text', async () => {
      prisma.user.create.mockResolvedValue(created(UserRole.PATIENT));

      await service.register(dto);

      expect(argon2.hash).toHaveBeenCalledWith('Secret123', { type: 2 });
      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.passwordHash).toBe('hashed:Secret123');
      expect(JSON.stringify(data)).not.toContain('"Secret123"');
    });

    it('creates an ACTIVE patient with a patient profile and no therapist profile', async () => {
      prisma.user.create.mockResolvedValue(created(UserRole.PATIENT));

      await service.register(dto);

      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.role).toBe(UserRole.PATIENT);
      expect(data.status).toBe(AccountStatus.ACTIVE);
      expect(data.patientProfile).toEqual({ create: { fullName: 'Abel T' } });
      expect(data.therapistProfile).toBeUndefined();
    });

    it('creates a therapist profile with default fee and availability for therapists', async () => {
      prisma.user.create.mockResolvedValue(created(UserRole.THERAPIST));

      await service.register({ ...dto, role: UserRole.THERAPIST });

      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.therapistProfile).toEqual({
        create: { fullName: 'Abel T', consultationFee: 0, availability: {} },
      });
      expect(data.patientProfile).toBeUndefined();
    });

    it('returns a token, the user and the full name, but never the password hash', async () => {
      prisma.user.create.mockResolvedValue(created(UserRole.PATIENT));

      const result = await service.register(dto);

      expect(result).toEqual({
        accessToken: 'signed.jwt.token',
        tokenType: 'Bearer',
        expiresIn: 3600,
        user: {
          id: 'u1',
          email: dto.email,
          role: UserRole.PATIENT,
          status: AccountStatus.ACTIVE,
          fullName: 'Abel T',
        },
      });
      expect(JSON.stringify(result)).not.toContain('hashed:');
    });

    it('returns 409 when the email already exists', async () => {
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('duplicate', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('does not turn unexpected database errors into a 409', async () => {
      const failure = new Error('connection lost');
      prisma.user.create.mockRejectedValue(failure);
      await expect(service.register(dto)).rejects.toBe(failure);
    });
  });

  describe('login', () => {
    const activeUser = {
      id: 'u1',
      email: 'abel@example.com',
      role: UserRole.PATIENT,
      status: AccountStatus.ACTIVE,
      passwordHash: 'hashed:Secret123',
      patientProfile: { fullName: 'Abel T' },
      therapistProfile: null,
      adminProfile: null,
    };
    const credentials = { email: 'abel@example.com', password: 'Secret123' };

    it('returns a token and the user for correct credentials', async () => {
      prisma.user.findUnique.mockResolvedValue(activeUser);

      const result = await service.login(credentials);

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user).toEqual({
        id: 'u1',
        email: 'abel@example.com',
        role: UserRole.PATIENT,
        status: AccountStatus.ACTIVE,
        fullName: 'Abel T',
      });
      expect(jwt.signAsync).toHaveBeenCalledWith(
        { sub: 'u1', role: UserRole.PATIENT },
        { expiresIn: 3600 },
      );
    });

    it('reads the full name from the therapist profile for therapists', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        role: UserRole.THERAPIST,
        patientProfile: null,
        therapistProfile: { fullName: 'Dr. Hana M' },
      });
      const result = await service.login(credentials);
      expect(result.user.fullName).toBe('Dr. Hana M');
    });

    it('returns a null full name when the user has no profile', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        patientProfile: null,
      });
      const result = await service.login(credentials);
      expect(result.user.fullName).toBeNull();
    });

    it('rejects a wrong password with 401', async () => {
      prisma.user.findUnique.mockResolvedValue(activeUser);
      await expect(
        service.login({ ...credentials, password: 'wrong' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('rejects an unknown email with the same 401 message as a wrong password', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(activeUser);
      const wrongPassword = await service
        .login({ ...credentials, password: 'wrong' })
        .catch((e: UnauthorizedException) => e);

      prisma.user.findUnique.mockResolvedValueOnce(null);
      const unknownEmail = await service
        .login({ email: 'nobody@example.com', password: 'whatever1' })
        .catch((e: UnauthorizedException) => e);

      expect(unknownEmail).toBeInstanceOf(UnauthorizedException);
      expect((unknownEmail as UnauthorizedException).message).toBe(
        (wrongPassword as UnauthorizedException).message,
      );
    });

    it('still runs a password verification when the email is unknown', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await service
        .login({ email: 'nobody@example.com', password: 'whatever1' })
        .catch(() => undefined);
      expect(argon2.verify).toHaveBeenCalledTimes(1);
    });

    it.each([
      AccountStatus.SUSPENDED,
      AccountStatus.DISABLED,
      AccountStatus.PENDING,
    ])(
      'rejects a %s account with 403 once the password is correct',
      async (status) => {
        prisma.user.findUnique.mockResolvedValue({ ...activeUser, status });
        await expect(service.login(credentials)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
        expect(jwt.signAsync).not.toHaveBeenCalled();
      },
    );

    it('does not reveal a suspended account to someone with the wrong password', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: AccountStatus.SUSPENDED,
      });
      await expect(
        service.login({ ...credentials, password: 'wrong' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('token lifetime', () => {
    it('uses JWT_EXPIRES_IN_SECONDS from the configuration', async () => {
      config.get.mockReturnValue('900');
      service = build();
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'abel@example.com',
        role: UserRole.PATIENT,
        status: AccountStatus.ACTIVE,
        passwordHash: 'hashed:Secret123',
        patientProfile: { fullName: 'Abel T' },
        therapistProfile: null,
        adminProfile: null,
      });

      const result = await service.login({
        email: 'abel@example.com',
        password: 'Secret123',
      });

      expect(result.expiresIn).toBe(900);
      expect(jwt.signAsync).toHaveBeenCalledWith(expect.anything(), {
        expiresIn: 900,
      });
    });
  });
});
