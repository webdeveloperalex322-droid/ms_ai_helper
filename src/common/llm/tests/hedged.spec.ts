import { describe, expect, it, vi } from 'vitest';
import { hedged } from '../hedged';

const after = <T>(ms: number, value: T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));
const never = () => new Promise<string>(() => {});

describe('hedged', () => {
  it('makes one request when the answer is quick', async () => {
    const attempt = vi.fn(() => after(5, 'fast'));

    expect(await hedged(attempt, { hedgeAfterMs: 40, timeoutMs: 500 })).toBe('fast');
    await after(60, null);
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('answers from the second request when the first one is stuck', async () => {
    const attempt = vi.fn().mockImplementationOnce(never).mockResolvedValueOnce('second');

    expect(await hedged(attempt, { hedgeAfterMs: 20, timeoutMs: 500 })).toBe('second');
  });

  it('repeats a failed request at once and reports the second failure', async () => {
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(new Error('first'))
      .mockRejectedValueOnce(new Error('second'));

    await expect(hedged(attempt, { hedgeAfterMs: 5000, timeoutMs: 9000 })).rejects.toThrow(
      'second',
    );
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('gives up at the deadline when both are stuck', async () => {
    await expect(hedged(never, { hedgeAfterMs: 10, timeoutMs: 40 })).rejects.toThrow('LLM timeout');
  });
});
