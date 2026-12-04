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
  verify: jest.fn(async (hash: string, plain: string) => hash === `hashed:${plain}`),
}));

describe('AuthService', () => {
  const prisma = { user: { create: jest.fn(), findUnique: jest.fn() } };
  const jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };
  const config = { get: jest.fn().mockReturnValue(undefined) };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    jwt.signAsync.mockResolvedValue('signed.jwt.token');
    service = new AuthService(prisma as never, jwt as never, config as never);
  });

  describe('register', () => {
    const dto = {
      email: 'abel@example.com',
      password: 'Secret123',
      fullName: 'Abel T',
      role: UserRole.PATIENT,
    };

    it('stores a hash, creates a patient profile and returns a token without the hash', async () => {
      prisma.user.create.mockResolvedValue({
        id: 'u1',
        email: dto.email,
        role: UserRole.PATIENT,
        status: AccountStatus.ACTIVE,
      });

      const result = await service.register(dto);

      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.passwordHash).toBe('hashed:Secret123');
      expect(data.passwordHash).not.toBe(dto.password);
      expect(data.patientProfile.create.fullName).toBe('Abel T');
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(JSON.stringify(result)).not.toContain('hashed:');
    });

    it('creates a therapist profile for therapists', async () => {
      prisma.user.create.mockResolvedValue({
        id: 'u2',
        email: 't@example.com',
        role: UserRole.THERAPIST,
        status: AccountStatus.ACTIVE,
      });

      await service.register({ ...dto, role: UserRole.THERAPIST });

      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.therapistProfile.create.fullName).toBe('Abel T');
      expect(data.patientProfile).toBeUndefined();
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

    it('returns a token and the user for correct credentials', async () => {
      prisma.user.findUnique.mockResolvedValue(activeUser);
      const result = await service.login({
        email: 'abel@example.com',
        password: 'Secret123',
      });
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user.fullName).toBe('Abel T');
      expect(jwt.signAsync).toHaveBeenCalledWith(
        { sub: 'u1', role: UserRole.PATIENT },
        { expiresIn: 3600 },
      );
    });

    it('gives the same 401 for a wrong password and an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(activeUser);
      await expect(
        service.login({ email: 'abel@example.com', password: 'wrong' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.login({ email: 'nobody@example.com', password: 'whatever1' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(argon2.verify).toHaveBeenCalledTimes(2);
    });

    it('rejects a suspended account only after the password is verified', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: AccountStatus.SUSPENDED,
      });
      await expect(
        service.login({ email: 'abel@example.com', password: 'Secret123' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});