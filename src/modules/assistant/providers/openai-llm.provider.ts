import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LLMProvider,
  IntentParseInput,
  IntentResult,
  RerankerInput,
  LLMRerankerResult,
  KnowledgeAnswerInput,
  KnowledgeAnswerResult,
} from './llm.provider.interface';
import {
  LLM_CLIENT_TOKEN,
  LlmClient,
  LlmClientError,
} from '../../../common/llm/llm-client.interface';
import {
  buildIntentParseMessages,
  buildKnowledgeAnswerMessages,
  buildRerankMessages,
} from '../../../common/llm/llm-prompts';
import {
  parseIntentResponse,
  parseKnowledgeAnswerResponse,
  parseRerankResponse,
} from '../../../common/llm/llm-response.parser';
import { hedged } from '../../../common/llm/hedged';

@Injectable()
export class OpenAILLMProvider implements LLMProvider {
  private readonly logger = new Logger(OpenAILLMProvider.name);

  constructor(
    @Inject(LLM_CLIENT_TOKEN) private readonly llmClient: LlmClient,
    private readonly config: ConfigService,
  ) {}

  async parseIntent(input: IntentParseInput): Promise<IntentResult> {
    try {
      const messages = buildIntentParseMessages(input);
      // Nothing can be shown before the intent is known, so one stuck request must not hold it.
      return await hedged(
        async (isSecond) => {
          const response = await this.llmClient.chatCompletion({
            messages,
            useFallback: isSecond,
            response_format: { type: 'json_object' },
            max_tokens: this.config.get<number>('LLM_MAX_TOKENS') ?? 1500,
          });
          return parseIntentResponse(response.content);
        },
        {
          hedgeAfterMs: this.config.get<number>('LLM_INTENT_HEDGE_MS') ?? 2500,
          // Longer than for the answer: without an intent the guest gets an error, not a fallback.
          timeoutMs: 2 * (this.config.get<number>('LLM_TIMEOUT_MS') ?? 6000),
        },
      );
    } catch (error) {
      this.logError('parseIntent', error);
      throw error;
    }
  }

  async rerankAndAnswer(input: RerankerInput): Promise<LLMRerankerResult> {
    const maxCards = input.max_cards ?? this.config.get<number>('MAX_CARDS_IN_RESPONSE') ?? 5;

    try {
      const response = await this.llmClient.chatCompletion({
        messages: buildRerankMessages({ ...input, max_cards: maxCards }),
        response_format: { type: 'json_object' },
        max_tokens: this.config.get<number>('LLM_MAX_TOKENS') ?? 1500,
      });

      return parseRerankResponse(response.content, input.candidates, maxCards);
    } catch (error) {
      this.logError('rerankAndAnswer', error);
      throw error;
    }
  }

  async answerFromKnowledge(input: KnowledgeAnswerInput): Promise<KnowledgeAnswerResult> {
    try {
      const response = await this.llmClient.chatCompletion({
        messages: buildKnowledgeAnswerMessages(input),
        response_format: { type: 'json_object' },
        max_tokens: this.config.get<number>('LLM_MAX_TOKENS') ?? 1500,
      });

      return parseKnowledgeAnswerResponse(response.content, input.passages);
    } catch (error) {
      this.logError('answerFromKnowledge', error);
      throw error;
    }
  }

  private logError(operation: string, error: unknown): void {
    if (error instanceof LlmClientError) {
      this.logger.error(`${operation} failed [${error.code}]: ${error.message}`);
      return;
    }

    const message = error instanceof Error ? error.message : String(error);
    this.logger.error(`${operation} failed: ${message}`);
  }
}
