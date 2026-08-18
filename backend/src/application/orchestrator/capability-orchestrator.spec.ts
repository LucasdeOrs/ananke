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

  const orchestrator = new CapabilityOrchestrator(
    expenseManagement as never,
    budgetManagement as never,
    userConfiguration as never,
    financialPlanning as never,
    purchaseSimulation as never,
  );

  return { orchestrator, expenseManagement, budgetManagement, userConfiguration, financialPlanning, purchaseSimulation };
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
});
