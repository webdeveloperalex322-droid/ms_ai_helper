import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { OpenAILLMProvider } from '../../../modules/assistant/providers/openai-llm.provider';
import { LlmClient } from '../llm-client.interface';

describe('OpenAILLMProvider', () => {
  let provider: OpenAILLMProvider;
  let llmClient: LlmClient;

  beforeEach(() => {
    llmClient = {
      chatCompletion: vi.fn(),
      chatCompletionStream: vi.fn(),
      createEmbeddings: vi.fn(),
      getBalance: vi.fn(),
    };

    const config = {
      get: vi.fn((key: string) => {
        if (key === 'LLM_MAX_TOKENS') return 1500;
        if (key === 'MAX_CARDS_IN_RESPONSE') return 5;
        return undefined;
      }),
    } as unknown as ConfigService;

    provider = new OpenAILLMProvider(llmClient, config);
  });

  it('parseIntent delegates to LlmClient and parses JSON', async () => {
    vi.mocked(llmClient.chatCompletion).mockResolvedValue({
      content: JSON.stringify({
        intent: 'product_filter',
        slots: { category: 'roll' },
        need_clarification: false,
        confidence: 0.8,
      }),
      model: 'gpt-4o-mini',
    });

    const result = await provider.parseIntent({ message: 'покажи роллы' });

    expect(llmClient.chatCompletion).toHaveBeenCalledOnce();
    expect(result.intent).toBe('product_filter');
    expect(result.slots.category).toBe('roll');
  });

  it('rerankAndAnswer maps the numbers shown to the model back to product ids', async () => {
    vi.mocked(llmClient.chatCompletion).mockResolvedValue({
      content: JSON.stringify({
        reply_text: 'Готово',
        selected: [{ n: 2, reason: 'б' }, { n: '1', reason: 'а' }, { n: 2 }, { n: 0 }, { n: 9 }],
      }),
      model: 'm',
    });
    const candidate = (product_id: string, name: string) => ({
      product_id,
      name,
      price: 100,
      currency: 'RUB',
    });

    const result = await provider.rerankAndAnswer({
      user_request: 'роллы',
      constraints: {},
      candidates: [candidate('uuid-a', 'Ролл А'), candidate('uuid-b', 'Ролл Б')],
    });

    expect(result.selected).toEqual([
      { product_id: 'uuid-b', reason: 'б' },
      { product_id: 'uuid-a', reason: 'а' },
    ]);
    const prompt = JSON.stringify(vi.mocked(llmClient.chatCompletion).mock.calls[0][0].messages);
    expect(prompt).toContain('n=2; name=Ролл Б');
    expect(prompt).not.toContain('uuid-b');
  });

  it('rerankAndAnswer filters invalid product ids', async () => {
    vi.mocked(llmClient.chatCompletion).mockResolvedValue({
      content: JSON.stringify({
        selected: [
          { product_id: 'p1', reason: 'подходит' },
          { product_id: 'fake', reason: 'не из списка' },
        ],
        reply_text: 'Готово',
      }),
      model: 'gpt-4o-mini',
    });

    const result = await provider.rerankAndAnswer({
      user_request: 'сет до 1500',
      constraints: { budget_max: 1500 },
      candidates: [{ product_id: 'p1', name: 'Сет', price: 1200, currency: 'RUB' }],
      max_cards: 3,
    });

    expect(result.selected).toEqual([{ product_id: 'p1', reason: 'подходит' }]);
    expect(result.reply_text).toBe('Готово');
  });
});
