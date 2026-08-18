import { Injectable } from '@nestjs/common';
import { WithRecommendations } from '../../common/with-recommendations';
import { DomainException } from '../../domain/shared/domain-exception';
import { Recommendation } from '../../domain/recommendation/recommendation.model';
import { AiToolDefinition } from '../../ai/ai-provider.port';
import { BudgetManagementCapability } from '../capabilities/budget-management.capability';
import { ExpenseManagementCapability } from '../capabilities/expense-management.capability';
import { FinancialPlanningCapability } from '../capabilities/financial-planning.capability';
import { PurchaseSimulationCapability } from '../capabilities/purchase-simulation.capability';
import { UserConfigurationCapability } from '../capabilities/user-configuration.capability';
import { CreateBudgetDto } from '../../api/dto/create-budget.dto';
import { CreateExpenseDto } from '../../api/dto/create-expense.dto';
import { CreateSimulationDto } from '../../api/dto/create-simulation.dto';
import { ListBudgetsQueryDto } from '../../api/dto/list-budgets.query.dto';
import { ListExpensesQueryDto } from '../../api/dto/list-expenses.query.dto';
import { PeriodQueryDto } from '../../api/dto/period.query.dto';
import { UpdateProfileDto } from '../../api/dto/update-profile.dto';
import { DeleteExpenseActionDto, UpdateBudgetActionDto, UpdateExpenseActionDto } from './action-dtos';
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
// exactly one of the five approved capabilities.
@Injectable()
export class CapabilityOrchestrator {
  constructor(
    private readonly expenseManagement: ExpenseManagementCapability,
    private readonly budgetManagement: BudgetManagementCapability,
    private readonly userConfiguration: UserConfigurationCapability,
    private readonly financialPlanning: FinancialPlanningCapability,
    private readonly purchaseSimulation: PurchaseSimulationCapability,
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
