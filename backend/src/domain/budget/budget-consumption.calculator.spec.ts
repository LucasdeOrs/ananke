import { calculateBudgetConsumption } from './budget-consumption.calculator';

describe('calculateBudgetConsumption', () => {
  it('is within_limit when nothing has been spent', () => {
    const result = calculateBudgetConsumption(10000, 0);

    expect(result.remainingAmount).toBe(10000);
    expect(result.utilization).toBe(0);
    expect(result.status).toBe('within_limit');
  });

  it('is within_limit when consumed is below the limit', () => {
    const result = calculateBudgetConsumption(10000, 4500);

    expect(result.remainingAmount).toBe(5500);
    expect(result.utilization).toBe(45);
    expect(result.status).toBe('within_limit');
  });

  it('is within_limit at exactly 100% utilization', () => {
    const result = calculateBudgetConsumption(10000, 10000);

    expect(result.remainingAmount).toBe(0);
    expect(result.utilization).toBe(100);
    expect(result.status).toBe('within_limit');
  });

  it('is exceeded when consumed is greater than the limit, with utilization above 100', () => {
    const result = calculateBudgetConsumption(10000, 15000);

    expect(result.remainingAmount).toBe(-5000);
    expect(result.utilization).toBe(150);
    expect(result.status).toBe('exceeded');
  });

  it('rounds utilization to two decimal places', () => {
    const result = calculateBudgetConsumption(3000, 1000);

    expect(result.utilization).toBe(33.33);
  });
});
