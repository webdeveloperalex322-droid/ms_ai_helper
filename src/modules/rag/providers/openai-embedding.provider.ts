import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmbeddingProvider } from './embedding.provider.interface';
import { hedged } from '../../../common/llm/hedged';
import { LLM_CLIENT_TOKEN, LlmClient } from '../../../common/llm/llm-client.interface';

const MAX_CACHED_QUERIES = 500;
/** A query vector normally takes 0.3–0.6 s; a guest is waiting, so a stuck request is repeated. */
const QUERY_HEDGE = { hedgeAfterMs: 1000, timeoutMs: 3000 };

@Injectable()
export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  /** Query vectors by text. Holds promises, so a prefetch and its consumer share one request. */
  private readonly queries = new Map<string, Promise<number[]>>();

  constructor(
    @Inject(LLM_CLIENT_TOKEN) private readonly llmClient: LlmClient,
    private readonly config: ConfigService,
  ) {}

  modelName(): string {
    return this.config.get<string>('EMBEDDING_MODEL') ?? 'text-embedding-3-small';
  }

  dimensions(): number {
    return 1536;
  }

  async embed(text: string): Promise<number[]> {
    const cached = this.queries.get(text);
    if (cached) return cached;

    const pending = hedged(async (isSecond) => {
      const result = await this.llmClient.createEmbeddings(text, this.modelName(), {
        useFallback: isSecond,
      });
      return result.embeddings[0] ?? [];
    }, QUERY_HEDGE);
    this.queries.set(text, pending);
    if (this.queries.size > MAX_CACHED_QUERIES) {
      this.queries.delete(this.queries.keys().next().value!);
    }

    try {
      return await pending;
    } catch (error) {
      this.queries.delete(text);
      throw error;
    }
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const result = await this.llmClient.createEmbeddings(texts, this.modelName());
    return result.embeddings;
  }
}
