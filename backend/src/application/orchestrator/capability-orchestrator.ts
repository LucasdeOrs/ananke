import { Injectable } from '@nestjs/common';
import { WithRecommendations } from '../../common/with-recommendations';
import { DomainException } from '../../domain/shared/domain-exception';
import { Recommendation } from '../../domain/recommendation/recommendation.model';
import { AiToolDefinition } from '../../ai/ai-provider.port';
import { BudgetManagementCapability } from '../capabilities/budget-management.capability';
import { CategoryManagementCapability } from '../capabilities/category-management.capability';
import { ExpenseManagementCapability } from '../capabilities/expense-management.capability';
import { FinancialInsightsCapability } from '../capabilities/financial-insights.capability';
import { FinancialPlanningCapability } from '../capabilities/financial-planning.capability';
import { GoalManagementCapability } from '../capabilities/goal-management.capability';
import { PurchaseSimulationCapability } from '../capabilities/purchase-simulation.capability';
import { RecurringExpenseManagementCapability } from '../capabilities/recurring-expense-management.capability';
import { UserConfigurationCapability } from '../capabilities/user-configuration.capability';
import { CreateBudgetDto } from '../../api/dto/create-budget.dto';
import { CreateCategoryDto } from '../../api/dto/create-category.dto';
import { CreateExpenseDto } from '../../api/dto/create-expense.dto';
import { CreateGoalDto } from '../../api/dto/create-goal.dto';
import { CreateRecurringExpenseDto } from '../../api/dto/create-recurring-expense.dto';
import { CreateSimulationDto } from '../../api/dto/create-simulation.dto';
import { ListBudgetsQueryDto } from '../../api/dto/list-budgets.query.dto';
import { ListExpensesQueryDto } from '../../api/dto/list-expenses.query.dto';
import { PeriodQueryDto } from '../../api/dto/period.query.dto';
import { SuggestCategoryQueryDto } from '../../api/dto/suggest-category.query.dto';
import { UpdateProfileDto } from '../../api/dto/update-profile.dto';
import {
  DeleteCategoryActionDto,
  DeleteExpenseActionDto,
  DeleteGoalActionDto,
  DeleteRecurringExpenseActionDto,
  UpdateBudgetActionDto,
  UpdateCategoryActionDto,
  UpdateExpenseActionDto,
  UpdateGoalActionDto,
  UpdateRecurringExpenseActionDto,
} from './action-dtos';
import { CAPABILITY_ACTIONS } from './capability-actions';
import { validateDto } from './validate-dto';

export interface CapabilityActionResult {
  data: unknown;
  recommendations: Recommendation[];
}

// The bridge between the AI and business logic (docs/System-architecture.md:
// "Capability Orchestrator"). Contains no financial logic, no repository
// access, and no calculations — it only validates the AI's requested
// parameters (reusing the same DTOs the HTTP layer uses) and dispatches to
// exactly one of the approved capabilities.
@Injectable()
export class CapabilityOrchestrator {
  constructor(
    private readonly expenseManagement: ExpenseManagementCapability,
    private readonly budgetManagement: BudgetManagementCapability,
    private readonly userConfiguration: UserConfigurationCapability,
    private readonly financialPlanning: FinancialPlanningCapability,
    private readonly purchaseSimulation: PurchaseSimulationCapability,
    private readonly categoryManagement: CategoryManagementCapability,
    private readonly goalManagement: GoalManagementCapability,
    private readonly recurringExpenseManagement: RecurringExpenseManagementCapability,
    private readonly financialInsights: FinancialInsightsCapability,
  ) {}

  getToolDefinitions(): AiToolDefinition[] {
    return CAPABILITY_ACTIONS.map((action) => ({
      name: action.name,
      description: action.description,
      inputSchema: action.inputSchema,
    }));
  }

  async execute(
    userId: string,
    actionName: string,
    parameters: Record<string, unknown>,
  ): Promise<CapabilityActionResult> {
    const isKnownAction = CAPABILITY_ACTIONS.some((action) => action.name === actionName);
    if (!isKnownAction) {
      throw new DomainException({
        code: 'UNKNOWN_CAPABILITY_ACTION',
        message: `Unknown action: ${actionName}`,
      });
    }

    switch (actionName) {
      case 'register_expense': {
        const dto = await validateDto(CreateExpenseDto, parameters);
        return toActionResult(await this.expenseManagement.register(userId, dto));
      }
      case 'update_expense': {
        const { expenseId, ...rest } = await validateDto(UpdateExpenseActionDto, parameters);
        return toActionResult(await this.expenseManagement.update(userId, expenseId, rest));
      }
      case 'delete_expense': {
        const dto = await validateDto(DeleteExpenseActionDto, parameters);
        await this.expenseManagement.delete(userId, dto.expenseId);
        return toActionResult({ deleted: true });
      }
      case 'list_expenses': {
        const dto = await validateDto(ListExpensesQueryDto, parameters);
        return toActionResult(await this.expenseManagement.list(userId, dto));
      }
      case 'create_budget': {
        const dto = await validateDto(CreateBudgetDto, parameters);
        return toActionResult(await this.budgetManagement.create(userId, dto));
      }
      case 'update_budget': {
        const dto = await validateDto(UpdateBudgetActionDto, parameters);
        return toActionResult(
          await this.budgetManagement.updateLimit(userId, dto.budgetId, { limitAmount: dto.limitAmount }),
        );
      }
      case 'list_budgets': {
        const dto = await validateDto(ListBudgetsQueryDto, parameters);
        return toActionResult(await this.budgetManagement.list(userId, dto));
      }
      case 'get_profile': {
        return toActionResult(await this.userConfiguration.getProfile(userId));
      }
      case 'update_profile': {
        const dto = await validateDto(UpdateProfileDto, parameters);
        return toActionResult(await this.userConfiguration.updateProfile(userId, dto));
      }
      case 'get_projection': {
        const dto = await validateDto(PeriodQueryDto, parameters);
        return toActionResult(await this.financialPlanning.getProjection(userId, dto.month, dto.year));
      }
      case 'get_safe_to_spend': {
        const dto = await validateDto(PeriodQueryDto, parameters);
        return toActionResult(await this.financialPlanning.getSafeToSpend(userId, dto.month, dto.year));
      }
      case 'simulate_purchase': {
        const dto = await validateDto(CreateSimulationDto, parameters);
        return toActionResult(await this.purchaseSimulation.simulate(userId, dto));
      }
      case 'list_categories': {
        return toActionResult(await this.categoryManagement.list(userId));
      }
      case 'create_category': {
        const dto = await validateDto(CreateCategoryDto, parameters);
        return toActionResult(await this.categoryManagement.create(userId, dto));
      }
      case 'update_category': {
        const { categoryId, ...rest } = await validateDto(UpdateCategoryActionDto, parameters);
        return toActionResult(await this.categoryManagement.update(userId, categoryId, rest));
      }
      case 'delete_category': {
        const dto = await validateDto(DeleteCategoryActionDto, parameters);
        await this.categoryManagement.delete(userId, dto.categoryId);
        return toActionResult({ deleted: true });
      }
      case 'list_goals': {
        const dto = await validateDto(PeriodQueryDto, parameters);
        return toActionResult(await this.goalManagement.list(userId, dto.month, dto.year));
      }
      case 'create_goal': {
        const dto = await validateDto(CreateGoalDto, parameters);
        return toActionResult(await this.goalManagement.create(userId, dto));
      }
      case 'update_goal': {
        const dto = await validateDto(UpdateGoalActionDto, parameters);
        return toActionResult(await this.goalManagement.update(userId, dto.goalId, dto.targetAmount));
      }
      case 'delete_goal': {
        const dto = await validateDto(DeleteGoalActionDto, parameters);
        await this.goalManagement.delete(userId, dto.goalId);
        return toActionResult({ deleted: true });
      }
      case 'list_recurring_expenses': {
        return toActionResult(await this.recurringExpenseManagement.list(userId));
      }
      case 'create_recurring_expense': {
        const dto = await validateDto(CreateRecurringExpenseDto, parameters);
        return toActionResult(await this.recurringExpenseManagement.create(userId, dto));
      }
      case 'update_recurring_expense': {
        const { recurringExpenseId, ...rest } = await validateDto(UpdateRecurringExpenseActionDto, parameters);
        return toActionResult(await this.recurringExpenseManagement.update(userId, recurringExpenseId, rest));
      }
      case 'delete_recurring_expense': {
        const dto = await validateDto(DeleteRecurringExpenseActionDto, parameters);
        await this.recurringExpenseManagement.delete(userId, dto.recurringExpenseId);
        return toActionResult({ deleted: true });
      }
      case 'get_monthly_insights': {
        const dto = await validateDto(PeriodQueryDto, parameters);
        return toActionResult(await this.financialInsights.getMonthlySummary(userId, dto.month, dto.year));
      }
      case 'get_category_breakdown': {
        const dto = await validateDto(PeriodQueryDto, parameters);
        return toActionResult(await this.financialInsights.getCategoryBreakdown(userId, dto.month, dto.year));
      }
      case 'get_weekly_insights': {
        return toActionResult(await this.financialInsights.getWeeklySummary(userId));
      }
      case 'suggest_category_for_merchant': {
        const dto = await validateDto(SuggestCategoryQueryDto, parameters);
        return toActionResult(await this.categoryManagement.suggestForMerchant(userId, dto.merchant));
      }
      default:
        // Unreachable given the isKnownAction guard above; satisfies the compiler.
        throw new DomainException({
          code: 'UNKNOWN_CAPABILITY_ACTION',
          message: `Unknown action: ${actionName}`,
        });
    }
  }
}

function toActionResult(value: unknown): CapabilityActionResult {
  if (value instanceof WithRecommendations) {
    return { data: value.data, recommendations: value.recommendations };
  }
  return { data: value, recommendations: [] };
}
