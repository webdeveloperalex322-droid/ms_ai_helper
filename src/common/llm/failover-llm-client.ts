import { Logger, OnModuleInit } from '@nestjs/common';
import { hedged } from './hedged';
import {
  BalanceResult,
  ChatCompletionOptions,
  ChatCompletionResult,
  EmbeddingOptions,
  EmbeddingResult,
  LlmClient,
} from './llm-client.interface';

type InitialisedClient = LlmClient & OnModuleInit;

export interface FailoverOptions {
  /** Ask the second gateway too if the first has not answered a chat request by then. */
  failoverAfterMs: number;
}

const GIVE_UP_AFTER_MS = 60_000;
const PROBLEMS_TO_SWITCH = 2;
const SWITCH_FOR_MS = 60_000;

/**
 * Sends requests to the primary gateway and falls back to the second one when the primary fails
 * or is slow. After repeated problems requests start with the second gateway for a while, so that
 * guests do not wait for a dead one every time.
 */
export class FailoverLlmClient implements LlmClient, OnModuleInit {
  private readonly logger = new Logger(FailoverLlmClient.name);
  private problems = 0;
  private switchedUntil = 0;

  constructor(
    private readonly primary: InitialisedClient,
    private readonly fallback: InitialisedClient,
    private readonly options: FailoverOptions,
  ) {}

  onModuleInit(): void {
    this.primary.onModuleInit();
    this.fallback.onModuleInit();
  }

  chatCompletion(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const { useFallback, ...request } = options;
    // The caller repeats a request the primary has not answered: the next one must not wait again.
    if (useFallback && Date.now() >= this.switchedUntil) this.noteProblem(undefined);
    return this.run(useFallback, this.options.failoverAfterMs, (client) =>
      // A model name belongs to the primary gateway's catalog; the fallback has its own default.
      client.chatCompletion(
        client === this.fallback ? { ...request, model: undefined } : { ...request },
      ),
    );
  }

  createEmbeddings(
    input: string | string[],
    model?: string,
    options: EmbeddingOptions = {},
  ): Promise<EmbeddingResult> {
    // Switches on errors only: a big indexing batch is slow by nature and must not be sent twice.
    return this.run(options.useFallback, GIVE_UP_AFTER_MS, (client) =>
      client.createEmbeddings(input, model),
    );
  }

  chatCompletionStream(options: ChatCompletionOptions): AsyncIterable<string> {
    return this.primary.chatCompletionStream(options);
  }

  getBalance(): Promise<BalanceResult> {
    return this.primary.getBalance();
  }

  private run<T>(
    useFallback: boolean | undefined,
    hedgeAfterMs: number,
    request: (client: LlmClient) => Promise<T>,
  ): Promise<T> {
    const startsWithFallback = useFallback || Date.now() < this.switchedUntil;
    const order = startsWithFallback
      ? [this.fallback, this.primary]
      : [this.primary, this.fallback];

    let failure: unknown;
    let attempts = 0;
    return hedged(
      async () => {
        const client = order[attempts++];
        if (attempts === 2 && !startsWithFallback) this.noteProblem(failure);
        try {
          const result = await request(client);
          if (client === this.primary && attempts === 1) this.problems = 0;
          return result;
        } catch (error) {
          failure = error;
          throw error;
        }
      },
      { hedgeAfterMs, timeoutMs: GIVE_UP_AFTER_MS },
    );
  }

  private noteProblem(failure: unknown): void {
    this.problems += 1;
    const reason = failure instanceof Error ? failure.message : 'no answer in time';
    this.logger.warn(`Primary gateway problem: ${reason}. Asking the fallback gateway.`);

    if (this.problems < PROBLEMS_TO_SWITCH) return;
    this.switchedUntil = Date.now() + SWITCH_FOR_MS;
    // One more problem after the pause is enough to switch again.
    this.problems = PROBLEMS_TO_SWITCH - 1;
    this.logger.warn(`Starting with the fallback gateway for ${SWITCH_FOR_MS / 1000} s.`);
  }
}
