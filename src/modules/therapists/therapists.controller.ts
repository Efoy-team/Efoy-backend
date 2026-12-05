import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../common/types/authenticated-user';
import { UpdateTherapistProfileDto } from './dto/update-therapist-profile.dto';
import { TherapistsService } from './therapists.service';

@Controller('therapists')
export class TherapistsController {
  constructor(private readonly therapistsService: TherapistsService) {}

  // `me` routes are declared before `:id` so "me" is never parsed as an id.
  @Roles(UserRole.THERAPIST)
  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.therapistsService.getMine(user.id);
  }

  @Roles(UserRole.THERAPIST)
  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateTherapistProfileDto,
  ) {
    return this.therapistsService.updateMine(user.id, dto);
  }

  /** Any signed-in user can view an approved therapist's public profile. */
  @Get(':id')
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.therapistsService.getPublic(id);
  }
}
