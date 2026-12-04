import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, Prisma, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: {
    id: string;
    email: string;
    role: UserRole;
    status: AccountStatus;
    fullName: string | null;
  };
}

@Injectable()
export class AuthService {
  private readonly expiresIn: number;
  /** Verified against when the email is unknown, so response time does not reveal which emails exist. */
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    config: ConfigService,
  ) {
    this.expiresIn = Number(config.get('JWT_EXPIRES_IN_SECONDS') ?? 3600);
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    // One nested create = one transaction: the user and the profile exist together or not at all.
    const profile =
      dto.role === UserRole.THERAPIST
        ? {
            therapistProfile: {
              create: {
                fullName: dto.fullName,
                consultationFee: 0,
                availability: {},
              },
            },
          }
        : { patientProfile: { create: { fullName: dto.fullName } } };

    try {
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          role: dto.role,
          status: AccountStatus.ACTIVE,
          ...profile,
        },
        select: { id: true, email: true, role: true, status: true },
      });
      return this.buildResponse(user, dto.fullName);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        patientProfile: { select: { fullName: true } },
        therapistProfile: { select: { fullName: true } },
        adminProfile: { select: { fullName: true } },
      },
    });

    const passwordMatches = await argon2.verify(
      user?.passwordHash ?? (await this.getDummyHash()),
      dto.password,
    );
    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Checked only after the password is correct, so account state is not leaked to strangers.
    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException('This account is not active');
    }

    const fullName =
      user.patientProfile?.fullName ??
      user.therapistProfile?.fullName ??
      user.adminProfile?.fullName ??
      null;
    return this.buildResponse(user, fullName);
  }

  private async buildResponse(
    user: { id: string; email: string; role: UserRole; status: AccountStatus },
    fullName: string | null,
  ): Promise<AuthResponse> {
    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, role: user.role },
      { expiresIn: this.expiresIn },
    );
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.expiresIn,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
        fullName,
      },
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= argon2.hash('efoy-dummy-password', {
      type: argon2.argon2id,
    });
    return this.dummyHash;
  }
}