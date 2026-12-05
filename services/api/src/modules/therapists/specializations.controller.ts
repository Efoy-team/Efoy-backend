import { Controller, Get } from '@nestjs/common';
import { TherapistsService } from './therapists.service';

@Controller('specializations')
export class SpecializationsController {
  constructor(private readonly therapistsService: TherapistsService) {}

  @Get()
  list() {
    return this.therapistsService.listSpecializations();
  }
}
