import { Module } from '@nestjs/common';
import { CategoryManagementCapability } from '../../application/capabilities/category-management.capability';
import { CategoryService } from '../../application/services/category.service';
import { PrismaCategoryRepository } from '../../infrastructure/persistence/prisma-category.repository';
import { CATEGORY_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { CategoriesController } from './categories.controller';

@Module({
  controllers: [CategoriesController],
  providers: [
    CategoryManagementCapability,
    CategoryService,
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
  ],
  exports: [CategoryManagementCapability],
})
export class CategoriesModule {}
