import { Injectable, Logger } from '@nestjs/common';
import { CreateWalletDto } from 'src/wallet/wallet.dto';
import { ICreateWalletResponse } from 'src/wallet/wallet.interface';
import { MNEMONIC } from 'src/crypto/constant/crypto.constant';
import { EChain } from 'src/crypto/enum/crypto.enum';
import { EthereumService } from 'src/ethereum/ethereum.service';
import { TronService } from 'src/tron/tron.service';

type NewType = TronService;

@Injectable()
export class WalletService {
  private logger = new Logger('WalletService');
  private chainInstance: NewType | EthereumService;
  private chainEnv = process.env.CHAIN;

  constructor(
    private readonly ethService: EthereumService,
    private readonly tronService: TronService,
  ) {
    try {
      switch (this.chainEnv) {
        case EChain.TRON:
          this.chainInstance = this.tronService;
          break;
        case EChain.ETHEREUM:
          this.chainInstance = this.ethService;
          break;
        default:
          throw new Error('No chain service found');
      }
      this.chainInstance.init(MNEMONIC);
    } catch ({ message }) {
      this.logger.error(message);
      process.exit();
    }
  }

  public createWallet(createWalletDto: CreateWalletDto): ICreateWalletResponse {
    const { address, derivePath, publicKey, privateKey } =
      this.chainInstance.createWallet(createWalletDto);

    this.logger.log(`${this.chainEnv} successfully create wallet: ${address}`);

    return {
      address,
      derivePath,
      publicKey,
      privateKey,
    };
  }
}
