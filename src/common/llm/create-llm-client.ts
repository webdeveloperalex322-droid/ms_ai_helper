import { ConfigService } from '@nestjs/config';
import { AitunnelOpenAIClientService } from './aitunnel-openai-client.service';
import { RouteraiClientService } from './routerai-client.service';

/** Shared by LlmModule and the indexing scripts, so both use the same gateway. */
export function createLlmClient(config: ConfigService): AitunnelOpenAIClientService {
  return config.get<string>('LLM_GATEWAY') === 'routerai'
    ? new RouteraiClientService(config)
    : new AitunnelOpenAIClientService(config);
}
