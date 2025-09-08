import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';

import { EthereumModule } from './ethereum/ethereum.module';
import { TronModule } from './tron/tron.module';
import { HealthModule } from './health/health.module';
import { VaultModule } from './vault/vault.module';
import { RedisModule } from './redis/redis.module';
import { WalletModule } from './wallet/wallet.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    EthereumModule,
    TronModule,
    WalletModule,
    HealthModule,
    EventEmitterModule.forRoot(),
    VaultModule,
    RedisModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
