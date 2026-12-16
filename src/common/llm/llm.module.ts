import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createLlmClient } from './create-llm-client';
import { LLM_CLIENT_TOKEN } from './llm-client.interface';

@Global()
@Module({
  providers: [
    {
      provide: LLM_CLIENT_TOKEN,
      inject: [ConfigService],
      useFactory: createLlmClient,
    },
  ],
  exports: [LLM_CLIENT_TOKEN],
})
export class LlmModule {}
