import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Explicit select: passwordHash and other internals are never returned. */
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        mfaEnabled: true,
        createdAt: true,
        patientProfile: { select: { id: true, fullName: true } },
        therapistProfile: {
          select: { id: true, fullName: true, verificationStatus: true },
        },
        adminProfile: { select: { id: true, fullName: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}