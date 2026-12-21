import { Module } from '@nestjs/common';
import { NutritionImportService } from './services/nutrition-import.service';
import { NutritionReferenceService } from './services/nutrition-reference.service';

/**
 * Calories, macros and composition of the dishes from the network's
 * "Информация для потребителя" document (spec 024). The assistant uses the
 * reference service; the import service backs `pnpm nutrition:import`.
 */
@Module({
  providers: [NutritionReferenceService, NutritionImportService],
  exports: [NutritionReferenceService, NutritionImportService],
})
export class NutritionModule {}
