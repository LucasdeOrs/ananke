import { Module } from '@nestjs/common';
import { CategoryManagementCapability } from '../../application/capabilities/category-management.capability';
import { CategoryCorrectionService } from '../../application/services/category-correction.service';
import { CategorySuggestionService } from '../../application/services/category-suggestion.service';
import { CategoryService } from '../../application/services/category.service';
import { PrismaCategoryCorrectionRepository } from '../../infrastructure/persistence/prisma-category-correction.repository';
import { PrismaCategoryRepository } from '../../infrastructure/persistence/prisma-category.repository';
import { PrismaExpenseRepository } from '../../infrastructure/persistence/prisma-expense.repository';
import {
  CATEGORY_CORRECTION_REPOSITORY,
  CATEGORY_REPOSITORY,
  EXPENSE_REPOSITORY,
} from '../../infrastructure/persistence/tokens';
import { CategoriesController } from './categories.controller';

@Module({
  controllers: [CategoriesController],
  providers: [
    CategoryManagementCapability,
    CategoryService,
    CategorySuggestionService,
    CategoryCorrectionService,
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
    { provide: EXPENSE_REPOSITORY, useClass: PrismaExpenseRepository },
    { provide: CATEGORY_CORRECTION_REPOSITORY, useClass: PrismaCategoryCorrectionRepository },
  ],
  exports: [CategoryManagementCapability],
})
export class CategoriesModule {}
