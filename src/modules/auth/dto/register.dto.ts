import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '@prisma/client';

/** ADMIN accounts are never self-registered; they are provisioned separately. */
export const SELF_REGISTRATION_ROLES = [
  UserRole.PATIENT,
  UserRole.THERAPIST,
] as const;

export type SelfRegistrationRole = (typeof SELF_REGISTRATION_ROLES)[number];

const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/(?=.*[A-Za-z])(?=.*\d)/, {
    message: 'password must contain at least one letter and one number',
  })
  password!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName!: string;

  @IsIn(SELF_REGISTRATION_ROLES)
  role!: SelfRegistrationRole;
}