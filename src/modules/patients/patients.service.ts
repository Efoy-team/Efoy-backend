import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isValidTimeZone } from '../../common/utils/timezone';
import { PrismaService } from '../../database/prisma/prisma.service';
import { UpdatePatientProfileDto } from './dto/update-patient-profile.dto';

const PATIENT_SELECT = {
  id: true,
  fullName: true,
  displayName: true,
  language: true,
  timezone: true,
  user: { select: { email: true } },
} as const;

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMine(userId: string) {
    const profile = await this.prisma.patientProfile.findUnique({
      where: { userId },
      select: PATIENT_SELECT,
    });
    if (!profile) throw new NotFoundException('Patient profile not found');
    const { user, ...rest } = profile;
    return { ...rest, email: user.email };
  }

  async updateMine(userId: string, dto: UpdatePatientProfileDto) {
    if (dto.timezone !== undefined && !isValidTimeZone(dto.timezone)) {
      throw new BadRequestException('timezone must be a valid IANA time zone');
    }

    const exists = await this.prisma.patientProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Patient profile not found');

    // Explicit field list: nothing outside the DTO can reach the database.
    await this.prisma.patientProfile.update({
      where: { userId },
      data: {
        fullName: dto.fullName,
        displayName: dto.displayName,
        language: dto.language,
        timezone: dto.timezone,
      },
    });
    return this.getMine(userId);
  }
}
