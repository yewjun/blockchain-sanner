import { Module } from '@nestjs/common';
import { VaultModule } from 'src/vault/vault.module';
import { redisClientProvider } from './redis-client.provider';

@Module({
  imports: [VaultModule],
  providers: [redisClientProvider],
  exports: [redisClientProvider],
})
export class RedisModule {}
