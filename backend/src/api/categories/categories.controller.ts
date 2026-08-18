import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import { CategoryManagementCapability } from '../../application/capabilities/category-management.capability';
import { RequestWithUser } from '../../common/request-with-user';
import { CreateCategoryDto } from '../dto/create-category.dto';
import { SuggestCategoryQueryDto } from '../dto/suggest-category.query.dto';
import { UpdateCategoryDto } from '../dto/update-category.dto';

// Thin Communication Layer. Phase 3.2 — full CRUD. No business logic lives
// here (see CLAUDE.md architecture rules). Status codes follow the same
// convention as ExpensesController: @Post defaults to 201, @Put/@Delete
// default to 200 (not 204 — DELETE /expenses already established 200 with
// `data: null` as this project's convention, confirmed in
// expenses.e2e-spec.ts; Categories follows the same envelope for
// consistency rather than introducing a second DELETE convention).
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoryManagement: CategoryManagementCapability) {}

  @Get()
  async list(@Req() req: RequestWithUser) {
    return this.categoryManagement.list(req.userId);
  }

  // Better Categorization (Phase 3.7). Static path, declared before any
  // `:id` route would matter — there are none on this controller, but kept
  // in mind for future routes here.
  @Get('suggest')
  async suggest(@Req() req: RequestWithUser, @Query() query: SuggestCategoryQueryDto) {
    return this.categoryManagement.suggestForMerchant(req.userId, query.merchant);
  }

  @Post()
  async create(@Req() req: RequestWithUser, @Body() dto: CreateCategoryDto) {
    return this.categoryManagement.create(req.userId, dto);
  }

  @Put(':id')
  async update(@Req() req: RequestWithUser, @Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.categoryManagement.update(req.userId, id, dto);
  }

  @Delete(':id')
  async remove(@Req() req: RequestWithUser, @Param('id') id: string) {
    await this.categoryManagement.delete(req.userId, id);
    return null;
  }
}
