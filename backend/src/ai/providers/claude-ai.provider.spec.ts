import { ConfigService } from '@nestjs/config';

// `mockCreate` is allowed to be referenced inside the jest.mock factory below
// because Jest special-cases identifiers prefixed with "mock" when hoisting.
const mockCreate = jest.fn();
const mockAnthropicConstructor = jest.fn().mockImplementation(() => ({
  messages: { create: mockCreate },
}));

jest.mock('@anthropic-ai/sdk', () => ({
  __esModule: true,
  default: mockAnthropicConstructor,
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { ClaudeAiProvider } = require('./claude-ai.provider') as typeof import('./claude-ai.provider');

function buildConfig(overrides: Record<string, string | undefined> = {}): ConfigService {
  return { get: (key: string) => overrides[key] } as unknown as ConfigService;
}

describe('ClaudeAiProvider', () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockAnthropicConstructor.mockClear();
  });

  it('passes a 30s default timeout to the Anthropic client when ANTHROPIC_TIMEOUT_MS is not set', () => {
    new ClaudeAiProvider(buildConfig());

    expect(mockAnthropicConstructor).toHaveBeenCalledWith(expect.objectContaining({ timeout: 30_000 }));
  });

  it('passes the configured ANTHROPIC_TIMEOUT_MS to the Anthropic client', () => {
    new ClaudeAiProvider(buildConfig({ ANTHROPIC_TIMEOUT_MS: '5000' }));

    expect(mockAnthropicConstructor).toHaveBeenCalledWith(expect.objectContaining({ timeout: 5000 }));
  });

  it('maps a timed-out/network/SDK auth failure to AI_PROVIDER_UNAVAILABLE instead of leaking it', async () => {
    mockCreate.mockRejectedValue(new Error('Request timed out.'));
    const provider = new ClaudeAiProvider(buildConfig());

    await expect(provider.converse({ systemPrompt: 's', tools: [], messages: [] })).rejects.toMatchObject({
      error: { code: 'AI_PROVIDER_UNAVAILABLE' },
    });
  });
});
