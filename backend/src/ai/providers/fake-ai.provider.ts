import { AiConversationRequest, AiDecision, AiProviderPort } from '../ai-provider.port';

// Deterministic test double — never wired into any real module's providers.
// Scripted with a fixed queue of decisions, one consumed per `converse` call,
// so tests can assert on the plumbing (which tool got called, how errors are
// fed back, the iteration cap) without depending on real Claude output.
export class FakeAiProvider implements AiProviderPort {
  private readonly queue: AiDecision[];
  readonly receivedRequests: AiConversationRequest[] = [];

  constructor(decisions: AiDecision[]) {
    this.queue = [...decisions];
  }

  async converse(request: AiConversationRequest): Promise<AiDecision> {
    this.receivedRequests.push(request);
    const next = this.queue.shift();
    if (!next) {
      throw new Error('FakeAiProvider: no more scripted decisions available.');
    }
    return next;
  }
}
