import { Body, Controller, Post } from '@nestjs/common';
import { CreateWalletDto } from 'src/wallet/wallet.dto';
import { ICreateWalletResponse } from 'src/wallet/wallet.interface';
import { WalletService } from './wallet.service';

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Post('/create')
  createWallet(
    @Body() createWalletDto: CreateWalletDto,
  ): ICreateWalletResponse {
    return this.walletService.createWallet(createWalletDto);
  }
}
