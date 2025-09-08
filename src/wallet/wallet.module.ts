import { Module } from '@nestjs/common';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';
import { EthereumModule } from 'src/ethereum/ethereum.module';
import { TronModule } from 'src/tron/tron.module';

@Module({
  imports: [TronModule, EthereumModule],
  providers: [WalletService],
  controllers: [WalletController],
  exports: [WalletService],
})
export class WalletModule {}
