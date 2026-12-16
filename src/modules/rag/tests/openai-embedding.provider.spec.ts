import { describe, expect, it, vi } from 'vitest';
import { OpenAIEmbeddingProvider } from '../providers/openai-embedding.provider';

function build(createEmbeddings: ReturnType<typeof vi.fn>) {
  return new OpenAIEmbeddingProvider({ createEmbeddings } as any, { get: () => undefined } as any);
}

describe('OpenAIEmbeddingProvider.embed', () => {
  it('shares one request between a prefetch and the search that follows it', async () => {
    const createEmbeddings = vi.fn(async () => ({ embeddings: [[1, 2]], model: 'm' }));
    const provider = build(createEmbeddings);

    const prefetch = provider.embed('часы работы');

    expect(await provider.embed('часы работы')).toEqual([1, 2]);
    expect(await prefetch).toEqual([1, 2]);
    expect(createEmbeddings).toHaveBeenCalledTimes(1);
  });

  it('does not remember a failure', async () => {
    const createEmbeddings = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce({ embeddings: [[3]], model: 'm' });
    const provider = build(createEmbeddings);

    await expect(provider.embed('супы')).rejects.toThrow('down');
    expect(await provider.embed('супы')).toEqual([3]);
  });
});
