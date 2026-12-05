import { Module } from '@nestjs/common';
import { SpecializationsController } from './specializations.controller';
import { TherapistsController } from './therapists.controller';
import { TherapistsService } from './therapists.service';

@Module({
  controllers: [TherapistsController, SpecializationsController],
  providers: [TherapistsService],
  exports: [TherapistsService],
})
export class TherapistsModule {}
