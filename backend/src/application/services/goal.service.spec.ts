import { Goal } from '../../domain/goal/goal.entity';
import { GoalListFilter, GoalRepository } from '../../domain/goal/goal.repository';
import { GoalService } from './goal.service';

class InMemoryGoalRepository implements GoalRepository {
  readonly items = new Map<string, Goal>();

  async findById(id: string, userId: string): Promise<Goal | null> {
    const goal = this.items.get(id);
    return goal && goal.userId === userId ? goal : null;
  }

  async list(userId: string, filter: GoalListFilter): Promise<Goal[]> {
    return [...this.items.values()].filter(
      (g) => g.userId === userId && g.planningMonth === filter.month && g.planningYear === filter.year,
    );
  }

  async save(goal: Goal): Promise<Goal> {
    this.items.set(goal.id, goal);
    return goal;
  }

  async update(goal: Goal): Promise<Goal> {
    this.items.set(goal.id, goal);
    return goal;
  }

  async delete(id: string, userId: string): Promise<void> {
    const goal = this.items.get(id);
    if (goal && goal.userId === userId) {
      this.items.delete(id);
    }
  }
}

const USER_ID = 'user-1';
const OTHER_USER_ID = 'user-2';

function buildService() {
  const repository = new InMemoryGoalRepository();
  const service = new GoalService(repository);
  return { service, repository };
}

describe('GoalService', () => {
  describe('create', () => {
    it('creates a goal for the user', async () => {
      const { service } = buildService();

      const goal = await service.create(USER_ID, {
        type: 'vacation',
        targetAmount: 200000,
        planningMonth: 8,
        planningYear: 2026,
      });

      expect(goal.id).toBeDefined();
      expect(goal.type).toBe('vacation');
      expect(goal.targetAmount.value).toBe(200000);
      expect(goal.userId).toBe(USER_ID);
    });

    it('defaults to the current month/year when not provided', async () => {
      const { service } = buildService();
      const now = new Date();

      const goal = await service.create(USER_ID, { type: 'vacation', targetAmount: 200000 });

      expect(goal.planningMonth).toBe(now.getUTCMonth() + 1);
      expect(goal.planningYear).toBe(now.getUTCFullYear());
    });

    it('allows two goals with the same type in the same period (no uniqueness enforced)', async () => {
      const { service } = buildService();

      await service.create(USER_ID, { type: 'vacation', targetAmount: 200000, planningMonth: 8, planningYear: 2026 });
      const second = await service.create(USER_ID, {
        type: 'vacation',
        targetAmount: 300000,
        planningMonth: 8,
        planningYear: 2026,
      });

      expect(second.id).toBeDefined();
    });

    it('throws INVALID_TYPE for an empty type', async () => {
      const { service } = buildService();

      await expect(service.create(USER_ID, { type: '', targetAmount: 200000 })).rejects.toMatchObject({
        error: { code: 'INVALID_TYPE', field: 'type' },
      });
    });

    it('throws INVALID_AMOUNT for a zero or negative targetAmount', async () => {
      const { service } = buildService();

      await expect(service.create(USER_ID, { type: 'vacation', targetAmount: 0 })).rejects.toMatchObject({
        error: { code: 'INVALID_AMOUNT' },
      });
    });
  });

  describe('list', () => {
    it('lists only goals for the requested period', async () => {
      const { service } = buildService();
      await service.create(USER_ID, { type: 'vacation', targetAmount: 200000, planningMonth: 8, planningYear: 2026 });
      await service.create(USER_ID, { type: 'vacation', targetAmount: 100000, planningMonth: 9, planningYear: 2026 });

      const goals = await service.list(USER_ID, 8, 2026);

      expect(goals.length).toBe(1);
      expect(goals[0].planningMonth).toBe(8);
    });

    it('does not return goals belonging to a different user', async () => {
      const { service } = buildService();
      await service.create(OTHER_USER_ID, { type: 'vacation', targetAmount: 200000, planningMonth: 8, planningYear: 2026 });

      const goals = await service.list(USER_ID, 8, 2026);

      expect(goals).toEqual([]);
    });
  });

  describe('updateTargetAmount', () => {
    it('updates the target amount of an existing goal', async () => {
      const { service } = buildService();
      const goal = await service.create(USER_ID, {
        type: 'vacation',
        targetAmount: 200000,
        planningMonth: 8,
        planningYear: 2026,
      });

      const updated = await service.updateTargetAmount(USER_ID, goal.id, 350000);

      expect(updated.targetAmount.value).toBe(350000);
      expect(updated.type).toBe('vacation'); // unchanged
    });

    it('throws GOAL_NOT_FOUND for a non-existent goal', async () => {
      const { service } = buildService();

      await expect(service.updateTargetAmount(USER_ID, 'missing-id', 1000)).rejects.toMatchObject({
        error: { code: 'GOAL_NOT_FOUND', field: 'goalId' },
      });
    });

    it('throws GOAL_NOT_FOUND when the goal belongs to a different user', async () => {
      const { service } = buildService();
      const goal = await service.create(OTHER_USER_ID, { type: 'vacation', targetAmount: 200000 });

      await expect(service.updateTargetAmount(USER_ID, goal.id, 1000)).rejects.toMatchObject({
        error: { code: 'GOAL_NOT_FOUND' },
      });
    });
  });

  describe('delete', () => {
    it('deletes an existing goal', async () => {
      const { service, repository } = buildService();
      const goal = await service.create(USER_ID, { type: 'vacation', targetAmount: 200000 });

      await service.delete(USER_ID, goal.id);

      expect(await repository.findById(goal.id, USER_ID)).toBeNull();
    });

    it('throws GOAL_NOT_FOUND for a non-existent goal', async () => {
      const { service } = buildService();

      await expect(service.delete(USER_ID, 'missing-id')).rejects.toMatchObject({
        error: { code: 'GOAL_NOT_FOUND', field: 'goalId' },
      });
    });

    it('throws GOAL_NOT_FOUND when the goal belongs to a different user', async () => {
      const { service } = buildService();
      const goal = await service.create(OTHER_USER_ID, { type: 'vacation', targetAmount: 200000 });

      await expect(service.delete(USER_ID, goal.id)).rejects.toMatchObject({
        error: { code: 'GOAL_NOT_FOUND' },
      });
    });
  });
});
