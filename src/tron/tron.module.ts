import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { TronService } from './tron.service';
import { TronController } from './tron.controller';
import { TronscanService } from './tronscan.service';
import { RedisModule } from 'src/redis/redis.module';
import { VaultModule } from 'src/vault/vault.module';
import { RpcService } from 'src/rpc/rpc.service';

@Module({
  imports: [HttpModule, RedisModule, VaultModule],
  providers: [TronService, TronscanService, RpcService],
  controllers: [TronController],
  exports: [TronService, TronscanService],
})
export class TronModule {}
