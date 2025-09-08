import { HttpService } from '@nestjs/axios';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { lastValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';
import { VaultService } from 'src/vault/vault.service';

@Injectable()
export class EtherscanService {
  static testnetHost = 'https://api-goerli.etherscan.io';
  static api = `${EtherscanService.testnetHost}/api`;

  private logger = new Logger('EtherscanService');
  private apiKey = '';

  constructor(
    private readonly httpService: HttpService,
    @Inject('vaultService') private readonly vaultService: VaultService,
  ) {
    this.apiKey = this.vaultService.getEtherscanApiKey;
  }

  async callGetApi(url: string) {
    return lastValueFrom(
      this.httpService.get(url).pipe(map((res) => res.data)),
    );
  }

  async getContractAbi(contractAddr: string) {
    try {
      const url = `${EtherscanService.api}?module=contract&action=getabi&address=${contractAddr}&apikey=${this.apiKey}`;
      const response = await this.callGetApi(url);
      return response.result;
    } catch ({ message }) {
      this.logger.error(`Error get contract ABI: ${message}`);
    }
  }

  async getAccountBalance(address: string) {
    try {
      const url = `${EtherscanService.api}?module=account&action=balance&address=${address}&tag=latest&apikey=${this.apiKey}`;
      const response = await this.callGetApi(url);
      return response.result;
    } catch ({ message }) {
      this.logger.error(`Error get account balance: ${message}`);
    }
  }
}
