import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TherapistsService } from './therapists.service';

describe('TherapistsService', () => {
  const tx = {
    therapistProfile: { update: jest.fn() },
    therapistSpecialization: { deleteMany: jest.fn(), createMany: jest.fn() },
  };
  const prisma = {
    therapistProfile: { findUnique: jest.fn(), findFirst: jest.fn() },
    specialization: { count: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<void>) =>
      fn(tx),
    ),
  };
  let service: TherapistsService;

  const row = {
    id: 't1',
    fullName: 'Dr. Hana M',
    bio: null,
    yearsExperience: 5,
    languages: ['en', 'am'],
    consultationFee: new Prisma.Decimal('250.50'),
    availability: {},
    verificationStatus: 'APPROVED',
    specializations: [{ specialization: { id: 's1', name: 'Anxiety' } }],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TherapistsService(prisma as never);
  });

  it('shows an approved therapist without internal fields', async () => {
    prisma.therapistProfile.findFirst.mockResolvedValue(row);
    const result = await service.getPublic('t1');
    expect(result.consultationFee).toBe(250.5);
    expect(result.specializations).toEqual([{ id: 's1', name: 'Anxiety' }]);
    expect(result).not.toHaveProperty('verificationStatus');
  });

  it('returns 404 for a therapist who is not approved', async () => {
    prisma.therapistProfile.findFirst.mockResolvedValue(null);
    await expect(service.getPublic('t1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const where = prisma.therapistProfile.findFirst.mock.calls[0][0].where;
    expect(where.verificationStatus).toBe('APPROVED');
  });

  it('includes the verification status in the therapist’s own view', async () => {
    prisma.therapistProfile.findUnique.mockResolvedValue(row);
    const result = await service.getMine('u1');
    expect(result.verificationStatus).toBe('APPROVED');
  });

  it('rejects unknown specializations without writing anything', async () => {
    prisma.therapistProfile.findUnique.mockResolvedValue({ id: 't1' });
    prisma.specialization.count.mockResolvedValue(1);
    await expect(
      service.updateMine('u1', { specializationIds: ['a', 'b'] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an availability slot that ends before it starts', async () => {
    prisma.therapistProfile.findUnique.mockResolvedValue({ id: 't1' });
    await expect(
      service.updateMine('u1', {
        availability: {
          slots: [{ day: 'MONDAY', start: '12:00', end: '09:00' }],
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('replaces specializations inside one transaction', async () => {
    prisma.therapistProfile.findUnique
      .mockResolvedValueOnce({ id: 't1' })
      .mockResolvedValueOnce(row);
    prisma.specialization.count.mockResolvedValue(2);

    await service.updateMine('u1', { specializationIds: ['s1', 's2'] });

    expect(tx.therapistSpecialization.deleteMany).toHaveBeenCalledWith({
      where: { therapistId: 't1' },
    });
    expect(
      tx.therapistSpecialization.createMany.mock.calls[0][0].data,
    ).toHaveLength(2);
  });
});
