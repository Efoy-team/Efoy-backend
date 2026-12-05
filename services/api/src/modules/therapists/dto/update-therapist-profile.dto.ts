import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const WEEKDAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

const TIME_24H = /^([01]\d|2[0-3]):[0-5]\d$/;

export class AvailabilitySlotDto {
  @IsIn(WEEKDAYS)
  day!: (typeof WEEKDAYS)[number];

  @Matches(TIME_24H, { message: 'start must be HH:mm (24-hour)' })
  start!: string;

  @Matches(TIME_24H, { message: 'end must be HH:mm (24-hour)' })
  end!: string;
}

/** Stored as JSON: { "slots": [{ "day": "MONDAY", "start": "09:00", "end": "12:00" }] } */
export class AvailabilityDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AvailabilitySlotDto)
  slots!: AvailabilitySlotDto[];
}

/**
 * Every field is optional. Send only what should change.
 * verificationStatus is deliberately not here: only an admin can change it.
 */
export class UpdateTherapistProfileDto {
  @ValidateIf((o: UpdateTherapistProfileDto) => o.fullName !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName?: string;

  /** Send null to clear it. */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string | null;

  @ValidateIf((o: UpdateTherapistProfileDto) => o.yearsExperience !== undefined)
  @IsInt()
  @Min(0)
  @Max(60)
  yearsExperience?: number;

  @ValidateIf((o: UpdateTherapistProfileDto) => o.languages !== undefined)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(32, { each: true })
  languages?: string[];

  @ValidateIf((o: UpdateTherapistProfileDto) => o.consultationFee !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000)
  consultationFee?: number;

  @ValidateIf((o: UpdateTherapistProfileDto) => o.availability !== undefined)
  @ValidateNested()
  @Type(() => AvailabilityDto)
  availability?: AvailabilityDto;

  /** The full set of specialization ids. It replaces the current set. */
  @ValidateIf(
    (o: UpdateTherapistProfileDto) => o.specializationIds !== undefined,
  )
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  specializationIds?: string[];
}
