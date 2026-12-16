import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FailoverLlmClient } from '../failover-llm-client';

const answer = (content: string) => ({ content, model: 'm' });
const never = () => new Promise<never>(() => {});
const REQUEST = { messages: [{ role: 'user' as const, content: 'привет' }] };

function build() {
  const client = (name: string) => ({
    onModuleInit: vi.fn(),
    chatCompletion: vi.fn(async (_options: object) => answer(name)),
    chatCompletionStream: vi.fn(),
    createEmbeddings: vi.fn(async () => ({ embeddings: [[1]], model: name })),
    getBalance: vi.fn(),
  });
  const primary = client('primary');
  const fallback = client('fallback');
  const failover = new FailoverLlmClient(primary as any, fallback as any, {
    failoverAfterMs: 5000,
  });
  const ask = async (options = {}) =>
    (await failover.chatCompletion({ ...REQUEST, ...options })).content;
  return { primary, fallback, failover, ask };
}

describe('FailoverLlmClient', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('leaves the fallback alone while the primary works', async () => {
    const { ask, fallback } = build();

    expect(await ask()).toBe('primary');
    expect(fallback.chatCompletion).not.toHaveBeenCalled();
  });

  it('answers through the fallback with its own model when the primary fails', async () => {
    const { ask, primary, fallback } = build();
    primary.chatCompletion.mockRejectedValue(new Error('402'));

    expect(await ask({ model: 'meta/some-model' })).toBe('fallback');
    expect(fallback.chatCompletion.mock.calls[0][0]).toMatchObject({ model: undefined });
  });

  it('asks the fallback when the primary is silent', async () => {
    const { ask, primary } = build();
    primary.chatCompletion.mockImplementation(never);

    const reply = ask();
    await vi.advanceTimersByTimeAsync(5000);

    expect(await reply).toBe('fallback');
  });

  it('starts with the fallback for a minute after two problems, then tries the primary', async () => {
    const { ask, primary } = build();
    primary.chatCompletion.mockRejectedValue(new Error('503'));
    await ask();
    await ask();
    await ask();
    expect(primary.chatCompletion).toHaveBeenCalledTimes(2);

    primary.chatCompletion.mockResolvedValue(answer('primary'));
    await vi.advanceTimersByTimeAsync(60_001);
    expect(await ask()).toBe('primary');
  });

  it('counts a repeated request and the silence behind it as two problems', async () => {
    const { ask, primary } = build();
    primary.chatCompletion.mockImplementation(never);

    const first = ask();
    await ask({ useFallback: true });
    await vi.advanceTimersByTimeAsync(5000);
    await first;
    expect(await ask()).toBe('fallback');
    expect(primary.chatCompletion).toHaveBeenCalledTimes(1);
  });

  it('uses the primary if the fallback fails first', async () => {
    const { ask, fallback } = build();
    fallback.chatCompletion.mockRejectedValue(new Error('down'));

    expect(await ask({ useFallback: true })).toBe('primary');
  });

  it('reports an error when both gateways fail', async () => {
    const { ask, primary, fallback } = build();
    primary.chatCompletion.mockRejectedValue(new Error('first'));
    fallback.chatCompletion.mockRejectedValue(new Error('second'));

    await expect(ask()).rejects.toThrow('second');
  });

  it('does not repeat a slow embedding batch, but does recover a failed one', async () => {
    const { failover, primary, fallback } = build();
    primary.createEmbeddings.mockImplementationOnce(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ embeddings: [[1]], model: 'primary' }), 20_000),
        ),
    );
    const slow = failover.createEmbeddings(['а', 'б'], 'text-embedding-3-small');
    await vi.advanceTimersByTimeAsync(20_000);
    expect((await slow).model).toBe('primary');
    expect(fallback.createEmbeddings).not.toHaveBeenCalled();

    primary.createEmbeddings.mockRejectedValueOnce(new Error('503'));
    await failover.createEmbeddings(['а'], 'text-embedding-3-small');
    expect(fallback.createEmbeddings).toHaveBeenCalledWith(['а'], 'text-embedding-3-small');
  });
});
