import { ConfigService } from '@nestjs/config';
import { AitunnelOpenAIClientService } from './aitunnel-openai-client.service';
import { FailoverLlmClient } from './failover-llm-client';
import { RouteraiClientService } from './routerai-client.service';

const DEFAULT_FAILOVER_AFTER_MS = 4000;

function gatewayClient(gateway: string | undefined, config: ConfigService) {
  return gateway === 'routerai'
    ? new RouteraiClientService(config)
    : new AitunnelOpenAIClientService(config);
}

/** Shared by LlmModule and the indexing scripts, so both use the same gateways. */
export function createLlmClient(
  config: ConfigService,
): AitunnelOpenAIClientService | FailoverLlmClient {
  const primary = gatewayClient(config.get<string>('LLM_GATEWAY'), config);
  const fallbackGateway = config.get<string>('LLM_FALLBACK_GATEWAY');
  if (!fallbackGateway) return primary;

  const fallbackConfig = {
    get: (key: string) => config.get(key === 'LLM_MODEL' ? 'LLM_FALLBACK_MODEL' : key),
  } as ConfigService;
  return new FailoverLlmClient(primary, gatewayClient(fallbackGateway, fallbackConfig), {
    // The scripts read process.env, where the number is a string.
    failoverAfterMs: Number(config.get('LLM_FAILOVER_AFTER_MS') ?? DEFAULT_FAILOVER_AFTER_MS),
  });
}
