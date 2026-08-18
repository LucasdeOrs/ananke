import { WithRecommendations } from '../../common/with-recommendations';
import { CapabilityOrchestrator } from './capability-orchestrator';
import { CAPABILITY_ACTIONS } from './capability-actions';

const USER_ID = 'user-1';

function buildOrchestrator() {
  const expenseManagement = {
    register: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    list: jest.fn(),
  };
  const budgetManagement = {
    create: jest.fn(),
    updateLimit: jest.fn(),
    list: jest.fn(),
  };
  const userConfiguration = {
    getProfile: jest.fn(),
    updateProfile: jest.fn(),
  };
  const financialPlanning = {
    getProjection: jest.fn(),
    getSafeToSpend: jest.fn(),
  };
  const purchaseSimulation = {
    simulate: jest.fn(),
  };
  const categoryManagement = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    suggestForMerchant: jest.fn(),
  };
  const goalManagement = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const recurringExpenseManagement = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const financialInsights = {
    getMonthlySummary: jest.fn(),
    getCategoryBreakdown: jest.fn(),
    getWeeklySummary: jest.fn(),
  };

  const orchestrator = new CapabilityOrchestrator(
    expenseManagement as never,
    budgetManagement as never,
    userConfiguration as never,
    financialPlanning as never,
    purchaseSimulation as never,
    categoryManagement as never,
    goalManagement as never,
    recurringExpenseManagement as never,
    financialInsights as never,
  );

  return {
    orchestrator,
    expenseManagement,
    budgetManagement,
    userConfiguration,
    financialPlanning,
    purchaseSimulation,
    categoryManagement,
    goalManagement,
    recurringExpenseManagement,
    financialInsights,
  };
}

describe('CapabilityOrchestrator', () => {
  it('exposes exactly the registered actions as tool definitions', () => {
    const { orchestrator } = buildOrchestrator();

    const tools = orchestrator.getToolDefinitions();

    expect(tools).toHaveLength(CAPABILITY_ACTIONS.length);
    expect(tools.map((t) => t.name)).toEqual(CAPABILITY_ACTIONS.map((a) => a.name));
    for (const tool of tools) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema).toBeDefined();
    }
  });

  it('throws UNKNOWN_CAPABILITY_ACTION for a name outside the whitelist', async () => {
    const { orchestrator } = buildOrchestrator();

    await expect(orchestrator.execute(USER_ID, 'drop_database', {})).rejects.toMatchObject({
      error: { code: 'UNKNOWN_CAPABILITY_ACTION' },
    });
  });

  it('rejects register_expense with missing required parameters before calling the capability', async () => {
    const { orchestrator, expenseManagement } = buildOrchestrator();

    await expect(
      orchestrator.execute(USER_ID, 'register_expense', { amount: 1000 }),
    ).rejects.toMatchObject({ error: { code: 'INVALID_CAPABILITY_PARAMETERS' } });

    expect(expenseManagement.register).not.toHaveBeenCalled();
  });

  it('calls ExpenseManagementCapability.register with validated parameters', async () => {
    const { orchestrator, expenseManagement } = buildOrchestrator();
    expenseManagement.register.mockResolvedValue({ expense: { id: 'exp-1' } });

    const result = await orchestrator.execute(USER_ID, 'register_expense', {
      description: 'Coffee',
      amount: 1500,
      categoryId: '11111111-1111-4111-8111-111111111111',
      occurredAt: '2026-08-01T12:00:00Z',
    });

    expect(expenseManagement.register).toHaveBeenCalledWith(
      USER_ID,
      expect.objectContaining({ description: 'Coffee', amount: 1500 }),
    );
    expect(result.data).toEqual({ expense: { id: 'exp-1' } });
    expect(result.recommendations).toEqual([]);
  });

  it('unwraps WithRecommendations into { data, recommendations }', async () => {
    const { orchestrator, budgetManagement } = buildOrchestrator();
    const recommendation = { type: 'BUDGET_WARNING', severity: 'warning', title: 't', description: 'd' } as const;
    budgetManagement.list.mockResolvedValue(new WithRecommendations({ budgets: [] }, [recommendation]));

    const result = await orchestrator.execute(USER_ID, 'list_budgets', {});

    expect(result.data).toEqual({ budgets: [] });
    expect(result.recommendations).toEqual([recommendation]);
  });

  it('merges expenseId out of the parameters before calling update', async () => {
    const { orchestrator, expenseManagement } = buildOrchestrator();
    expenseManagement.update.mockResolvedValue({ expense: { id: 'exp-1' } });

    await orchestrator.execute(USER_ID, 'update_expense', {
      expenseId: '11111111-1111-4111-8111-111111111111',
      amount: 2000,
    });

    expect(expenseManagement.update).toHaveBeenCalledWith(
      USER_ID,
      '11111111-1111-4111-8111-111111111111',
      expect.objectContaining({ amount: 2000 }),
    );
  });

  it('calls get_profile with no parameters required', async () => {
    const { orchestrator, userConfiguration } = buildOrchestrator();
    userConfiguration.getProfile.mockResolvedValue({ monthlyIncome: 0 });

    const result = await orchestrator.execute(USER_ID, 'get_profile', {});

    expect(userConfiguration.getProfile).toHaveBeenCalledWith(USER_ID);
    expect(result.data).toEqual({ monthlyIncome: 0 });
  });

  describe('category management (Phase 3.5)', () => {
    it('calls list_categories with no parameters required', async () => {
      const { orchestrator, categoryManagement } = buildOrchestrator();
      categoryManagement.list.mockResolvedValue({ categories: [] });

      const result = await orchestrator.execute(USER_ID, 'list_categories', {});

      expect(categoryManagement.list).toHaveBeenCalledWith(USER_ID);
      expect(result.data).toEqual({ categories: [] });
    });

    it('calls create_category with validated parameters', async () => {
      const { orchestrator, categoryManagement } = buildOrchestrator();
      categoryManagement.create.mockResolvedValue({ id: 'cat-1', name: 'Groceries' });

      await orchestrator.execute(USER_ID, 'create_category', { name: 'Groceries' });

      expect(categoryManagement.create).toHaveBeenCalledWith(USER_ID, { name: 'Groceries' });
    });

    it('merges categoryId out of the parameters before calling update_category', async () => {
      const { orchestrator, categoryManagement } = buildOrchestrator();
      categoryManagement.update.mockResolvedValue({ id: 'cat-1', name: 'Food & Drink' });

      await orchestrator.execute(USER_ID, 'update_category', {
        categoryId: '11111111-1111-4111-8111-111111111111',
        name: 'Food & Drink',
      });

      expect(categoryManagement.update).toHaveBeenCalledWith(
        USER_ID,
        '11111111-1111-4111-8111-111111111111',
        { name: 'Food & Drink' },
      );
    });

    it('calls delete_category and returns a deleted marker', async () => {
      const { orchestrator, categoryManagement } = buildOrchestrator();

      const result = await orchestrator.execute(USER_ID, 'delete_category', {
        categoryId: '11111111-1111-4111-8111-111111111111',
      });

      expect(categoryManagement.delete).toHaveBeenCalledWith(USER_ID, '11111111-1111-4111-8111-111111111111');
      expect(result.data).toEqual({ deleted: true });
    });

    it('rejects suggest_category_for_merchant with a missing merchant before calling the capability', async () => {
      const { orchestrator, categoryManagement } = buildOrchestrator();

      await expect(orchestrator.execute(USER_ID, 'suggest_category_for_merchant', {})).rejects.toMatchObject({
        error: { code: 'INVALID_CAPABILITY_PARAMETERS' },
      });
      expect(categoryManagement.suggestForMerchant).not.toHaveBeenCalled();
    });

    it('calls suggest_category_for_merchant with the merchant name', async () => {
      const { orchestrator, categoryManagement } = buildOrchestrator();
      categoryManagement.suggestForMerchant.mockResolvedValue({
        merchant: 'Uber',
        categoryId: 'cat-1',
        occurrences: 3,
        totalMatches: 4,
      });

      const result = await orchestrator.execute(USER_ID, 'suggest_category_for_merchant', { merchant: 'Uber' });

      expect(categoryManagement.suggestForMerchant).toHaveBeenCalledWith(USER_ID, 'Uber');
      expect(result.data).toMatchObject({ categoryId: 'cat-1' });
    });
  });

  describe('goal management (Phase 3.5)', () => {
    it('calls list_goals with an optional period', async () => {
      const { orchestrator, goalManagement } = buildOrchestrator();
      goalManagement.list.mockResolvedValue({ goals: [] });

      await orchestrator.execute(USER_ID, 'list_goals', { month: 8, year: 2026 });

      expect(goalManagement.list).toHaveBeenCalledWith(USER_ID, 8, 2026);
    });

    it('calls create_goal with validated parameters', async () => {
      const { orchestrator, goalManagement } = buildOrchestrator();
      goalManagement.create.mockResolvedValue({ id: 'goal-1' });

      await orchestrator.execute(USER_ID, 'create_goal', { type: 'vacation', targetAmount: 200000 });

      expect(goalManagement.create).toHaveBeenCalledWith(
        USER_ID,
        expect.objectContaining({ type: 'vacation', targetAmount: 200000 }),
      );
    });

    it('calls update_goal with goalId and targetAmount split out', async () => {
      const { orchestrator, goalManagement } = buildOrchestrator();
      goalManagement.update.mockResolvedValue({ id: 'goal-1', targetAmount: 300000 });

      await orchestrator.execute(USER_ID, 'update_goal', {
        goalId: '11111111-1111-4111-8111-111111111111',
        targetAmount: 300000,
      });

      expect(goalManagement.update).toHaveBeenCalledWith(
        USER_ID,
        '11111111-1111-4111-8111-111111111111',
        300000,
      );
    });

    it('calls delete_goal and returns a deleted marker', async () => {
      const { orchestrator, goalManagement } = buildOrchestrator();

      const result = await orchestrator.execute(USER_ID, 'delete_goal', {
        goalId: '11111111-1111-4111-8111-111111111111',
      });

      expect(goalManagement.delete).toHaveBeenCalledWith(USER_ID, '11111111-1111-4111-8111-111111111111');
      expect(result.data).toEqual({ deleted: true });
    });
  });

  describe('recurring expense management (Phase 3.5)', () => {
    it('calls list_recurring_expenses with no parameters required', async () => {
      const { orchestrator, recurringExpenseManagement } = buildOrchestrator();
      recurringExpenseManagement.list.mockResolvedValue({ recurringExpenses: [] });

      const result = await orchestrator.execute(USER_ID, 'list_recurring_expenses', {});

      expect(recurringExpenseManagement.list).toHaveBeenCalledWith(USER_ID);
      expect(result.data).toEqual({ recurringExpenses: [] });
    });

    it('rejects create_recurring_expense with an unsupported frequency before calling the capability', async () => {
      const { orchestrator, recurringExpenseManagement } = buildOrchestrator();

      await expect(
        orchestrator.execute(USER_ID, 'create_recurring_expense', {
          categoryId: '11111111-1111-4111-8111-111111111111',
          description: 'Netflix',
          amount: 4990,
          frequency: 'weekly',
          startDate: '2026-01-10T00:00:00Z',
        }),
      ).rejects.toMatchObject({ error: { code: 'INVALID_CAPABILITY_PARAMETERS' } });

      expect(recurringExpenseManagement.create).not.toHaveBeenCalled();
    });

    it('calls create_recurring_expense with validated parameters', async () => {
      const { orchestrator, recurringExpenseManagement } = buildOrchestrator();
      recurringExpenseManagement.create.mockResolvedValue({ id: 'rec-1' });

      await orchestrator.execute(USER_ID, 'create_recurring_expense', {
        categoryId: '11111111-1111-4111-8111-111111111111',
        description: 'Netflix',
        amount: 4990,
        frequency: 'monthly',
        startDate: '2026-01-10T00:00:00Z',
      });

      expect(recurringExpenseManagement.create).toHaveBeenCalledWith(
        USER_ID,
        expect.objectContaining({ description: 'Netflix', amount: 4990, frequency: 'monthly' }),
      );
    });

    it('merges recurringExpenseId out of the parameters before calling update, never passing frequency/startDate through', async () => {
      const { orchestrator, recurringExpenseManagement } = buildOrchestrator();
      recurringExpenseManagement.update.mockResolvedValue({ id: 'rec-1', amount: 5990 });

      await orchestrator.execute(USER_ID, 'update_recurring_expense', {
        recurringExpenseId: '11111111-1111-4111-8111-111111111111',
        amount: 5990,
        frequency: 'weekly',
        startDate: '2026-02-01T00:00:00Z',
      });

      expect(recurringExpenseManagement.update).toHaveBeenCalledWith(
        USER_ID,
        '11111111-1111-4111-8111-111111111111',
        { amount: 5990 },
      );
    });

    it('calls delete_recurring_expense and returns a deleted marker', async () => {
      const { orchestrator, recurringExpenseManagement } = buildOrchestrator();

      const result = await orchestrator.execute(USER_ID, 'delete_recurring_expense', {
        recurringExpenseId: '11111111-1111-4111-8111-111111111111',
      });

      expect(recurringExpenseManagement.delete).toHaveBeenCalledWith(
        USER_ID,
        '11111111-1111-4111-8111-111111111111',
      );
      expect(result.data).toEqual({ deleted: true });
    });
  });

  describe('financial insights (Phase 3.6)', () => {
    it('calls get_monthly_insights with an optional period', async () => {
      const { orchestrator, financialInsights } = buildOrchestrator();
      financialInsights.getMonthlySummary.mockResolvedValue({ totalSpent: 0 });

      await orchestrator.execute(USER_ID, 'get_monthly_insights', { month: 8, year: 2026 });

      expect(financialInsights.getMonthlySummary).toHaveBeenCalledWith(USER_ID, 8, 2026);
    });

    it('calls get_category_breakdown with an optional period', async () => {
      const { orchestrator, financialInsights } = buildOrchestrator();
      financialInsights.getCategoryBreakdown.mockResolvedValue({ categories: [] });

      await orchestrator.execute(USER_ID, 'get_category_breakdown', { month: 8, year: 2026 });

      expect(financialInsights.getCategoryBreakdown).toHaveBeenCalledWith(USER_ID, 8, 2026);
    });

    it('calls get_weekly_insights with no parameters required', async () => {
      const { orchestrator, financialInsights } = buildOrchestrator();
      financialInsights.getWeeklySummary.mockResolvedValue({ totalSpent: 0 });

      const result = await orchestrator.execute(USER_ID, 'get_weekly_insights', {});

      expect(financialInsights.getWeeklySummary).toHaveBeenCalledWith(USER_ID);
      expect(result.data).toEqual({ totalSpent: 0 });
    });
  });
});
