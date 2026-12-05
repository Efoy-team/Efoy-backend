import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export const SUPPORTED_LANGUAGES = ['en', 'am'] as const;

/** Every field is optional. Send only what should change. */
export class UpdatePatientProfileDto {
  @ValidateIf((o: UpdatePatientProfileDto) => o.fullName !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName?: string;

  /** Send null to clear it. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string | null;

  @ValidateIf((o: UpdatePatientProfileDto) => o.language !== undefined)
  @IsIn(SUPPORTED_LANGUAGES)
  language?: (typeof SUPPORTED_LANGUAGES)[number];

  @ValidateIf((o: UpdatePatientProfileDto) => o.timezone !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  timezone?: string;
}
