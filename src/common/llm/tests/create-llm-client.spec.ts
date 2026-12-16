import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it } from 'vitest';
import { createLlmClient } from '../create-llm-client';

interface SeenRequest {
  url?: string;
  authorization?: string;
  body: Record<string, unknown>;
}

let server: Server | undefined;

/** Local OpenAI-compatible stub: the SDK really sends the request over HTTP. */
async function startStub(seen: SeenRequest[], errorBody?: object): Promise<string> {
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      seen.push({
        url: req.url,
        authorization: req.headers.authorization,
        body: JSON.parse(raw),
      });
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify(
          errorBody ??
            (req.url?.endsWith('/embeddings')
              ? { model: 'm', data: [{ index: 0, embedding: [0.5] }] }
              : { model: 'm', choices: [{ message: { role: 'assistant', content: '{}' } }] }),
        ),
      );
    });
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`;
}

function clientFor(env: Record<string, string>) {
  const client = createLlmClient({ get: (key: string) => env[key] } as unknown as ConfigService);
  client.onModuleInit();
  return client;
}

const MESSAGES = [{ role: 'user' as const, content: 'привет' }];

describe('createLlmClient', () => {
  afterEach(() => {
    server?.close();
    server = undefined;
  });

  it('sends chat and embeddings to RouterAI with its key and author-prefixed models', async () => {
    const seen: SeenRequest[] = [];
    const url = await startStub(seen);
    const client = clientFor({
      LLM_GATEWAY: 'routerai',
      ROUTERAI_API_KEY: 'router-key',
      ROUTERAI_BASE_URL: url,
      OPENAI_API_KEY: 'tunnel-key',
      LLM_MODEL: 'gpt-6-luna',
      EMBEDDING_MODEL: 'text-embedding-3-small',
    });

    await client.chatCompletion({ messages: MESSAGES });
    await client.chatCompletion({ messages: MESSAGES, model: 'google/some-model' });
    await client.createEmbeddings('привет');

    expect(seen.map((r) => [r.url, r.body.model])).toEqual([
      ['/v1/chat/completions', 'openai/gpt-6-luna'],
      ['/v1/chat/completions', 'google/some-model'],
      ['/v1/embeddings', 'openai/text-embedding-3-small'],
    ]);
    expect(seen.every((r) => r.authorization === 'Bearer router-key')).toBe(true);
  });

  it('uses AITunnel with unchanged model names by default', async () => {
    const seen: SeenRequest[] = [];
    const url = await startStub(seen);
    const client = clientFor({
      OPENAI_API_KEY: 'tunnel-key',
      OPENAI_BASE_URL: url,
      ROUTERAI_API_KEY: 'router-key',
      LLM_MODEL: 'gpt-6-luna',
    });

    await client.chatCompletion({ messages: MESSAGES });

    expect(seen[0].body.model).toBe('gpt-6-luna');
    expect(seen[0].authorization).toBe('Bearer tunnel-key');
  });

  it('reports a provider error that arrives with HTTP 200', async () => {
    const url = await startStub([], { error: { message: 'model is rate-limited', code: 503 } });
    const client = clientFor({
      LLM_GATEWAY: 'routerai',
      ROUTERAI_API_KEY: 'router-key',
      ROUTERAI_BASE_URL: url,
    });

    await expect(client.chatCompletion({ messages: MESSAGES })).rejects.toThrow(
      /Gateway error 503: model is rate-limited/,
    );
    await expect(client.createEmbeddings('привет')).rejects.toThrow(/model is rate-limited/);
  });

  it('names the missing key of the selected gateway', async () => {
    const client = clientFor({ LLM_GATEWAY: 'routerai', OPENAI_API_KEY: 'tunnel-key' });

    await expect(client.chatCompletion({ messages: MESSAGES })).rejects.toThrow(
      /ROUTERAI_API_KEY is not configured/,
    );
  });
});
