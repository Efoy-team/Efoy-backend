import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AccountStatus, Prisma, VerificationStatus } from '@prisma/client';
import { instanceToPlain } from 'class-transformer';
import { PrismaService } from '../../database/prisma/prisma.service';
import { UpdateTherapistProfileDto } from './dto/update-therapist-profile.dto';

const THERAPIST_SELECT = {
  id: true,
  fullName: true,
  bio: true,
  yearsExperience: true,
  languages: true,
  consultationFee: true,
  availability: true,
  verificationStatus: true,
  specializations: {
    select: { specialization: { select: { id: true, name: true } } },
  },
} satisfies Prisma.TherapistProfileSelect;

type TherapistRow = Prisma.TherapistProfileGetPayload<{
  select: typeof THERAPIST_SELECT;
}>;

@Injectable()
export class TherapistsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The therapist's own profile, including their verification status. */
  async getMine(userId: string) {
    const row = await this.prisma.therapistProfile.findUnique({
      where: { userId },
      select: THERAPIST_SELECT,
    });
    if (!row) throw new NotFoundException('Therapist profile not found');
    return {
      ...this.toPublicView(row),
      verificationStatus: row.verificationStatus,
    };
  }

  /** What other users may see. Only approved therapists with an active account are visible (BR-001). */
  async getPublic(id: string) {
    const row = await this.prisma.therapistProfile.findFirst({
      where: {
        id,
        verificationStatus: VerificationStatus.APPROVED,
        user: { status: AccountStatus.ACTIVE },
      },
      select: THERAPIST_SELECT,
    });
    if (!row) throw new NotFoundException('Therapist not found');
    return this.toPublicView(row);
  }

  async updateMine(userId: string, dto: UpdateTherapistProfileDto) {
    const profile = await this.prisma.therapistProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException('Therapist profile not found');

    this.assertValidSlots(dto);
    if (dto.specializationIds) {
      await this.assertSpecializationsExist(dto.specializationIds);
    }

    // Profile fields and specializations change together or not at all.
    await this.prisma.$transaction(async (tx) => {
      await tx.therapistProfile.update({
        where: { id: profile.id },
        data: {
          fullName: dto.fullName,
          bio: dto.bio,
          yearsExperience: dto.yearsExperience,
          languages: dto.languages,
          consultationFee: dto.consultationFee,
          availability: dto.availability
            ? (instanceToPlain(dto.availability) as Prisma.InputJsonObject)
            : undefined,
        },
      });

      if (dto.specializationIds) {
        await tx.therapistSpecialization.deleteMany({
          where: { therapistId: profile.id },
        });
        await tx.therapistSpecialization.createMany({
          data: dto.specializationIds.map((specializationId) => ({
            therapistId: profile.id,
            specializationId,
          })),
        });
      }
    });

    return this.getMine(userId);
  }

  listSpecializations() {
    return this.prisma.specialization.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, description: true },
    });
  }

  private toPublicView(row: TherapistRow) {
    return {
      id: row.id,
      fullName: row.fullName,
      bio: row.bio,
      yearsExperience: row.yearsExperience,
      languages: row.languages,
      consultationFee: row.consultationFee.toNumber(),
      availability: row.availability,
      specializations: row.specializations.map((s) => s.specialization),
    };
  }

  private assertValidSlots(dto: UpdateTherapistProfileDto): void {
    const invalid = dto.availability?.slots.some(
      (slot) => slot.start >= slot.end,
    );
    if (invalid) {
      throw new BadRequestException(
        'Each availability slot must end after it starts',
      );
    }
  }

  private async assertSpecializationsExist(ids: string[]): Promise<void> {
    const found = await this.prisma.specialization.count({
      where: { id: { in: ids }, isActive: true },
    });
    if (found !== ids.length) {
      throw new BadRequestException('One or more specializations are invalid');
    }
  }
}
