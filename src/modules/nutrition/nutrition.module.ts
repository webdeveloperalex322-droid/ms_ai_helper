import { Module } from '@nestjs/common';
import { NutritionImportService } from './services/nutrition-import.service';
import { NutritionReferenceService } from './services/nutrition-reference.service';
import { NutritionPdfImportService } from './services/nutrition-pdf-import.service';

/**
 * Calories, macros and composition of the dishes from the network's
 * "Информация для потребителя" document (spec 024). The assistant uses the
 * reference service; the import service backs `pnpm nutrition:import`, the
 * PDF import service the admin upload (spec 025).
 */
@Module({
  providers: [NutritionReferenceService, NutritionImportService, NutritionPdfImportService],
  exports: [NutritionReferenceService, NutritionImportService, NutritionPdfImportService],
})
export class NutritionModule {}
