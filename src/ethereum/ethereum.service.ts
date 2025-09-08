import { Inject, Injectable } from '@nestjs/common';
import { Wallet, providers, ethers } from 'ethers';

import { CryptoService } from 'src/crypto/crypto.service';
import {
  COIN_TYPE,
  DEFAULT_WALLET_PATH,
} from 'src/crypto/constant/crypto.constant';
import { EChangePath, ECoinSymbol } from 'src/crypto/enum/crypto.enum';
import {
  IBalance,
  ICreateWallet,
  ICryptoDerivativePath,
  IDerivativePath,
  IPathKeyPairs,
} from 'src/crypto/interface/crypto.interface';
import { RedisService } from 'src/redis/redis.service';
import { VaultService } from 'src/vault/vault.service';
import { sleep } from 'src/utils';
import { ETHEREUM_CONFIG } from './config/ethereum.config';
import { EtherscanService } from './etherscan.service';
import { InfuraService } from './infura.service';
import { fromHexToString } from './utils/ethereum.utils';
import { IAddressQueryBalance } from './interface/ethereum.interface';
import { TDerivativePathParams } from 'src/crypto/type/crypto.type';

@Injectable()
export class EthereumService extends CryptoService {
  static provider = new providers.InfuraProvider('goerli');
  static coinSymbol = ECoinSymbol.ETH;
  static coinType = COIN_TYPE[EthereumService.coinSymbol].coinType;

  private addrsList = [];
  private contractAddrsList = [];
  private contractAbi = [];
  private queryBalanceList = [];

  constructor(
    private readonly infuraService: InfuraService,
    private readonly etherscanService: EtherscanService,
    @Inject('vaultService') private readonly vaultService: VaultService,
    @Inject('redisService') private readonly redisService: RedisService,
  ) {
    super('EthereumService');
  }

  public async init(mnemonicKey?: string) {
    const mnemonic = this.vaultService.getMnemonicCredentials || mnemonicKey;
    super.init(mnemonic);
    this.infuraService.init();

    this.addrsList = await this.redisService.getEthAddrList();
    this.contractAddrsList = await this.redisService.getEthContractAddrList();

    if (!this.addrsList.length) {
      this.logger.error(`No user address found in Redis`);
    } else {
      this.logger.log(`Redis list of user address: ${this.addrsList}`);
    }

    if (!this.contractAddrsList.length) {
      this.logger.error(`No contract address found in Redis`);
    } else {
      this.logger.log(
        `Redis list of contract address: ${this.contractAddrsList}`,
      );
    }

    this.initDefaultWallet();
    this.initContractAbi();
    this.runInterval();
  }

  private initDefaultWallet() {
    this.createWallet(DEFAULT_WALLET_PATH);
  }

  private runInterval() {
    setInterval(async () => {
      if (this.queryBalanceList.length) {
        try {
          await sleep(ETHEREUM_CONFIG.stepBack);
          const addresses = this.queryBalanceList.splice(0, 9);
          for (const { address, contractAddress } of addresses) {
            let balance: string;
            if (contractAddress === null) {
              balance = await this.etherscanService.getAccountBalance(address);
            } else {
              balance = await this.getTokenBalance(address, contractAddress);
            }

            this.streamBalance({
              address,
              balance,
              contractAddress,
            });
          }
        } catch ({ message }) {
          this.logger.error(message);
        }
      }
    }, ETHEREUM_CONFIG.apiInterval);
  }

  private async initContractAbi() {
    for (let i = 0; i < this.contractAddrsList.length; i++) {
      await sleep(ETHEREUM_CONFIG.stepBack);
      const contractAddress = this.contractAddrsList[i];
      const abi = await this.etherscanService.getContractAbi(contractAddress);
      this.contractAbi.push({
        contractAddress,
        abi,
      });
    }
  }

  private createKeyPairs(params: TDerivativePathParams): IPathKeyPairs {
    const { account, isHarden = true } = params;
    const derivePathParams: ICryptoDerivativePath = {
      ...params,
      change: params?.change || EChangePath.EXTERNAL,
      coinType: EthereumService.coinType,
    };

    if (isHarden) {
      derivePathParams.coinType = `${EthereumService.coinType}'`;
      derivePathParams.account = `${account}'`;
    }

    return this.deriveKeyFromPath(derivePathParams);
  }

  public getAddress(privateKey: string) {
    const ethWallet = new Wallet(privateKey);
    return ethWallet.address;
  }

  public createWallet(params: TDerivativePathParams): ICreateWallet {
    const pathKey = this.createKeyPairs(params);
    const address = this.getAddress(pathKey.privateKey);
    this.addrsList.push(address);
    return {
      ...pathKey,
      address,
      privateKey: '0x' + pathKey.privateKey,
      publicKey: '0x' + pathKey.publicKey,
    };
  }

  public async getTokenBalance(
    address: string,
    contractAddress: string,
  ): Promise<string> {
    const abi = this.findContractAbi(contractAddress);
    const contract = new ethers.Contract(
      contractAddress,
      abi,
      EthereumService.provider,
    );
    return fromHexToString(await contract.balanceOf(address));
  }

  public findContractAbi(contractAddress: string) {
    try {
      const findAbi = this.contractAbi.find(
        ({ contractAddress: ca }) => ca === contractAddress,
      );

      if (Object.keys(findAbi).length > 0) {
        return findAbi.abi;
      } else {
        throw new Error('Contract ABI not found');
      }
    } catch ({ message }) {
      this.logger.error(`Error find contract abi: ${message}`);
    }
  }

  public getContractAbi(contractAddress: string) {
    return this.findContractAbi(contractAddress);
  }

  public insertAddressToQueryBalanceList(params: IAddressQueryBalance) {
    this.queryBalanceList.push(params);
  }

  private streamBalance(_balance: IBalance) {
    const { address, balance, contractAddress } = _balance;
    this.redisService.streamEthBalance(_balance);
    this.logger.log(`Stream balance: ${address} ${balance} ${contractAddress}`);
  }

  get getAddressList() {
    return this.addrsList;
  }

  get getContractAddressList() {
    return this.contractAddrsList;
  }
}
