import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { lastValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';
import { ITransaction } from 'src/crypto/interface/crypto.interface';
import { intersectAddressArray } from 'src/utils';
import { EContractType } from './enum/tron.enum';
import {
  IAccountToken,
  IAddressBalance,
  IBlockStaticResponse,
  IBlockTransaction,
  IContractMap,
  ITransactionByBlockNumber,
  ITransactionByHash,
  ITransactionFromBlock,
} from './interface/tron.interface';
import {
  getAccounTokens,
  getBlockByNumber,
  getBlockStatistic,
  getTransactionByBlockNumber,
  getTransactionByHash,
} from './utils/tron.endpoint';
import {
  createTokenBalance,
  createTransactionByBlockTxn,
  createTransactionByTxnHash,
  filterContractMap,
} from './utils/tron.utils';

@Injectable()
export class TronscanService {
  static testnetHost = 'https://nileapi.tronscan.org';

  private logger = new Logger('TronscanService');
  private api = `${TronscanService.testnetHost}/api`;
  private txnPerPageLimit = 20;

  constructor(private readonly httpService: HttpService) {}

  async callGetApi(url: string): Promise<any> {
    return lastValueFrom(
      this.httpService.get(url).pipe(map((res) => res.data)),
    );
  }

  async apiBlockCount() {
    try {
      const endpoint = getBlockStatistic(this.api);
      const response = await lastValueFrom(this.httpService.get(endpoint));
      const { whole_block_count }: IBlockStaticResponse = response.data;
      return whole_block_count;
    } catch (err) {
      this.logger.error(err);
    }
  }

  async apiTransactionByHash(txnHash: string): Promise<ITransaction> {
    try {
      const result: ITransactionByHash = await this.callGetApi(
        getTransactionByHash(this.api, txnHash),
      );
      return createTransactionByTxnHash(result);
    } catch (err) {
      this.logger.error(`Error get transaction by hash : ${err}`);
    }
  }

  async apiNumberOfPageTxnInBlock(blockNum: number): Promise<number> {
    try {
      const blockInfo = await this.callGetApi(
        getBlockByNumber(this.api, blockNum),
      );

      let numberOfTxn = 0;
      if (blockInfo?.data.length > 0) {
        numberOfTxn = (blockInfo?.data[0]?.nrOfTrx || 0) % this.txnPerPageLimit;
      }
      return numberOfTxn;
    } catch (err) {
      this.logger.error(`Error number of page of transaction in block: ${err}`);
    }
  }

  async apiTransactionByBlockNum(
    page: number,
    blockNum: number,
  ): Promise<ITransactionByBlockNumber> {
    try {
      const start = page * this.txnPerPageLimit;
      const txnByBlockNum = await this.callGetApi(
        getTransactionByBlockNumber(
          this.api,
          blockNum,
          start,
          this.txnPerPageLimit,
        ),
      );

      if (!Object.keys(txnByBlockNum).length)
        throw new Error(`Transaction not found in block ${blockNum}`);

      const { contractMap, data } = txnByBlockNum;
      return {
        contractMap,
        blockTxns: data,
      };
    } catch (err) {
      this.logger.error(`Error get transaction by block number: ${err}`);
    }
  }

  async apiAccountTokenBalance(addr: string): Promise<IAccountToken> {
    let tokenBalance: IAccountToken = {};
    try {
      const { data } = await this.callGetApi(getAccounTokens(this.api, addr));
      tokenBalance = createTokenBalance(data);
    } catch (err) {
      this.logger.error(`Error get account token balance: ${err}`);
    }
    return tokenBalance;
  }

  private matchGeneratedAddressWithBlockAddr(
    addrsStack: string[],
    contractMap: IContractMap,
  ) {
    // filter out contract address, only store array of account address
    const filteredContractMap = filterContractMap(contractMap);

    // find system address exist in this block of transactions
    return intersectAddressArray(addrsStack, filteredContractMap);
  }

  private async pickBlockTransactionByAddr(
    newTxn: ITransactionFromBlock[],
    addrs: string[],
    blockTxns: IBlockTransaction[],
  ): Promise<ITransactionFromBlock[]> {
    try {
      await Promise.all(
        addrs.map(async (addr) => {
          await Promise.all(
            blockTxns.map(async (txn) => {
              const { ownerAddress, toAddress, hash, contractType } = txn;
              if (addr === ownerAddress || addr === toAddress) {
                let txnObj = createTransactionByBlockTxn(txn);
                const isTriggerContract =
                  contractType === EContractType.SMART_CONTRACT_TRANSACTION;

                // transaction that interact with smart contract
                if (isTriggerContract) {
                  txnObj = await this.apiTransactionByHash(hash);
                }

                newTxn.push({
                  ...txnObj,
                  address: addr,
                });
              }
            }),
          );
        }),
      );
    } catch (err) {
      this.logger.error(`Error pick block transacton by address: ${err}`);
    }

    return newTxn;
  }

  async findTransactionFromBlock(
    addrsStack: string[],
    blockNum: number,
  ): Promise<ITransactionFromBlock[]> {
    const latestTransactions: ITransactionFromBlock[] = [];
    const numOfPage = await this.apiNumberOfPageTxnInBlock(blockNum);

    for (let page = 0; page < numOfPage; page++) {
      const { contractMap, blockTxns } = await this.apiTransactionByBlockNum(
        page,
        blockNum,
      );

      const addrExistInBlock = this.matchGeneratedAddressWithBlockAddr(
        addrsStack,
        contractMap,
      );

      // there is transaction found in block for existing address generated
      if (addrExistInBlock.length > 0) {
        await this.pickBlockTransactionByAddr(
          latestTransactions,
          addrExistInBlock,
          blockTxns,
        );
      }
    }

    return latestTransactions;
  }

  async getAccountTokenBalance(addrsList: string[]): Promise<IAddressBalance> {
    const addressBalance: IAddressBalance = {};

    for (let i = 0; i < addrsList.length; i++) {
      const balance = await this.apiAccountTokenBalance(addrsList[i]);
      Object.assign(addressBalance, { [addrsList[i]]: balance });
    }

    return addressBalance;
  }
}
