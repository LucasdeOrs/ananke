import { RequestContext } from './request-context';
import { RequestContextService } from './request-context.service';

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('RequestContextService', () => {
  it('returns undefined when called outside of a run() context', () => {
    const service = new RequestContextService();

    expect(service.get()).toBeUndefined();
  });

  it('makes the context available to synchronous code inside run()', () => {
    const service = new RequestContextService();
    const context: RequestContext = { requestId: 'req-1', correlationId: 'corr-1' };

    service.run(context, () => {
      expect(service.get()).toEqual(context);
    });
  });

  it('propagates the context across async operations within the same run()', async () => {
    const service = new RequestContextService();
    const context: RequestContext = { requestId: 'req-1', correlationId: 'corr-1' };

    await service.run(context, async () => {
      await wait(10);
      expect(service.get()).toEqual(context);
    });
  });

  it('clears the context once run() has completed', async () => {
    const service = new RequestContextService();

    await service.run({ requestId: 'req-1', correlationId: 'corr-1' }, async () => {
      await wait(5);
    });

    expect(service.get()).toBeUndefined();
  });

  it('isolates context between two concurrent requests, even when one outlives the other', async () => {
    const service = new RequestContextService();
    const observedDuringA: Array<RequestContext | undefined> = [];
    const observedDuringB: Array<RequestContext | undefined> = [];

    async function simulateRequest(id: string, delayMs: number, observed: Array<RequestContext | undefined>) {
      await service.run({ requestId: id, correlationId: id }, async () => {
        observed.push(service.get());
        await wait(delayMs);
        observed.push(service.get());
      });
    }

    // B finishes first (shorter delay) while A is still in flight — proves
    // isolation isn't just "different objects", but survives interleaving.
    await Promise.all([
      simulateRequest('request-a', 20, observedDuringA),
      simulateRequest('request-b', 5, observedDuringB),
    ]);

    expect(observedDuringA).toEqual([
      { requestId: 'request-a', correlationId: 'request-a' },
      { requestId: 'request-a', correlationId: 'request-a' },
    ]);
    expect(observedDuringB).toEqual([
      { requestId: 'request-b', correlationId: 'request-b' },
      { requestId: 'request-b', correlationId: 'request-b' },
    ]);
  });
});
