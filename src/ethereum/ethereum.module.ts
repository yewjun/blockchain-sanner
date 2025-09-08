import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { EthereumController } from './ethereum.controller';
import { EthereumService } from './ethereum.service';
import { InfuraService } from './infura.service';
import { EtherscanService } from './etherscan.service';
import { RedisModule } from 'src/redis/redis.module';
import { VaultModule } from 'src/vault/vault.module';
import { RpcService } from 'src/rpc/rpc.service';

@Module({
  imports: [HttpModule, RedisModule, VaultModule],
  providers: [EthereumService, InfuraService, EtherscanService, RpcService],
  controllers: [EthereumController],
  exports: [EthereumService],
})
export class EthereumModule {}
