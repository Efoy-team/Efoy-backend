import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PatientsService } from './patients.service';

describe('PatientsService', () => {
  const prisma = {
    patientProfile: { findUnique: jest.fn(), update: jest.fn() },
  };
  let service: PatientsService;

  const profile = {
    id: 'p1',
    fullName: 'Abel T',
    displayName: null,
    language: 'en',
    timezone: 'UTC',
    user: { email: 'a@test.com' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PatientsService(prisma as never);
  });

  it('returns the profile with the email flattened in', async () => {
    prisma.patientProfile.findUnique.mockResolvedValue(profile);
    const result = await service.getMine('u1');
    expect(result.email).toBe('a@test.com');
    expect(result).not.toHaveProperty('user');
  });

  it('throws 404 when the profile does not exist', async () => {
    prisma.patientProfile.findUnique.mockResolvedValue(null);
    await expect(service.getMine('u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects an invalid time zone before touching the database', async () => {
    await expect(
      service.updateMine('u1', { timezone: 'Mars/Olympus' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.patientProfile.update).not.toHaveBeenCalled();
  });

  it('updates only the fields that were sent', async () => {
    prisma.patientProfile.findUnique
      .mockResolvedValueOnce({ id: 'p1' })
      .mockResolvedValueOnce(profile);
    await service.updateMine('u1', { timezone: 'Africa/Addis_Ababa' });
    const data = prisma.patientProfile.update.mock.calls[0][0].data;
    expect(data.timezone).toBe('Africa/Addis_Ababa');
    expect(data.fullName).toBeUndefined();
  });
});
