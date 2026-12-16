import { Injectable } from '@nestjs/common';
import { AitunnelOpenAIClientService, GatewaySettings } from './aitunnel-openai-client.service';
import { BalanceResult, LlmClientError } from './llm-client.interface';

/** RouterAI speaks the same OpenAI protocol; only the key, address and model names differ. */
@Injectable()
export class RouteraiClientService extends AitunnelOpenAIClientService {
  protected override gatewaySettings(): GatewaySettings {
    return {
      apiKey: this.config.get<string>('ROUTERAI_API_KEY') ?? '',
      apiKeyVariable: 'ROUTERAI_API_KEY',
      baseUrl: this.config.get<string>('ROUTERAI_BASE_URL') ?? 'https://routerai.ru/api/v1/',
    };
  }

  /** RouterAI names models `author/model`; bare names in our config are OpenAI's. */
  protected override modelId(model: string): string {
    return model.includes('/') ? model : `openai/${model}`;
  }

  override async getBalance(): Promise<BalanceResult> {
    throw new LlmClientError('RouterAI has no documented balance endpoint', 'API');
  }
}
