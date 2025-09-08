import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import * as WebSocket from 'ws';

import { ITransaction } from 'src/crypto/interface/crypto.interface';
import { RedisService } from 'src/redis/redis.service';
import { intersectAddressArray, sleep } from 'src/utils';

import { ETHEREUM_CONFIG, INFURA_CONFIG } from './config/ethereum.config';
import { ESubscribeType } from './enum/ethereum.enum';
import { EthereumService } from './ethereum.service';
import {
  INewHeadResult,
  INewLogResult,
  INewSubscriptionResponse,
  IProcessTransaction,
  IStreamTransactionParams,
  ISubscribeParamResponse,
  IUpdateAddressBalanceParams,
} from './interface/infura.interface';
import {
  convertEthHexBalance,
  decodeTransferEventLog,
  fromHexToNumber,
  fromHexToString,
  toChecksumAddress,
  toHex,
} from './utils/ethereum.utils';
import { EConfirmation } from 'src/crypto/enum/crypto.enum';
import { RpcService } from 'src/rpc/rpc.service';
import { IApiQueue, IRpcGetBlockByNumberResponse } from 'src/rpc/rpc.interface';
import { VaultService } from 'src/vault/vault.service';

@Injectable()
export class InfuraService {
  static testnetHost = 'https://goerli.infura.io/v3';
  static testnetWebsocket = 'wss://goerli.infura.io/ws/v3';

  private logger = new Logger('InfuraService');
  private api = '';
  private apiKey = '';
  private wssClient = null;
  private wssSubscription = {};
  private blockList = [];
  private apiQueue: IApiQueue[] = [];

  constructor(
    private readonly rpcService: RpcService,
    @Inject(forwardRef(() => EthereumService))
    private readonly ethereumService: EthereumService,
    @Inject('redisService') private readonly redisService: RedisService,
    @Inject('vaultService') private readonly vaultService: VaultService,
  ) {
    this.apiKey = this.vaultService.getInfuraApiKey;
    this.api = `${InfuraService.testnetHost}/${this.apiKey}`;
  }

  public async init() {
    this.wssConnect();
    this.runApiInterval();
  }

  private runApiInterval() {
    setInterval(async () => {
      if (this.apiQueue.length) {
        try {
          await sleep(INFURA_CONFIG.stepBack);
          const actions = this.apiQueue.splice(0, 9);
          for (const action of actions) {
            const { apiParams, callback } = action;
            const response = await this.rpcService.executeRpc(apiParams);

            callback({
              ...response,
              ...('callbackParams' in action && action.callbackParams),
            });
          }
        } catch ({ message }) {
          this.logger.error(message);
        }
      }
    }, INFURA_CONFIG.apiInterval);
  }

  private async wssConnect(): Promise<void> {
    return new Promise((resolve) => {
      const websocketEndpoint = `${InfuraService.testnetWebsocket}/${this.apiKey}`;
      this.wssClient = new WebSocket(websocketEndpoint);

      this.wssClient.on('open', () => {
        this.logger.log(`Websocket client connected`);
        this.socketSubscribeNewHeads();
        this.socketSubscribeLog();
        resolve();
      });

      this.wssClient.on('message', this.handleSocketMessage);

      this.wssClient.on('close', () => {
        this.logger.log(`Websocket disconnected`);
      });
    });
  }

  private socketSubscribeNewHeads() {
    this.wssClient.send(
      JSON.stringify({
        jsonrpc: '2.0',
        id: ESubscribeType.NEW_HEAD,
        method: 'eth_subscribe',
        params: ['newHeads'],
      }),
    );
  }

  private socketSubscribeLog() {
    const contractList = this.ethereumService.getContractAddressList;
    if (contractList.length) {
      this.wssClient.send(
        JSON.stringify({
          jsonrpc: '2.0',
          id: ESubscribeType.LOGS,
          method: 'eth_subscribe',
          params: [
            'logs',
            {
              address: contractList,
            },
          ],
        }),
      );

      this.logger.log(`Websocket subscribe contract address: ${contractList}`);
    }
  }

  private handleSocketMessage = (response: string) => {
    const data: INewSubscriptionResponse | ISubscribeParamResponse | any =
      JSON.parse(response);

    if ('id' in data && 'result' in data) {
      this.handleNewSubscription(data);
    }

    if ('method' in data && 'params' in data) {
      if (data.method === 'eth_subscription') {
        const { subscription, result } = data.params;
        const fn = this.wssSubscription[subscription];
        fn(result);
      }
    }
  };

  private async handleNewSubscription(response: INewSubscriptionResponse) {
    switch (response.id) {
      case ESubscribeType.NEW_HEAD:
        Object.assign(this.wssSubscription, {
          [response.result]: (data: INewHeadResult) => this.handleNewHead(data),
        });
        break;
      case ESubscribeType.LOGS:
        Object.assign(this.wssSubscription, {
          [response.result]: (data: INewLogResult) => this.handleNewLogs(data),
        });
        break;
    }
  }

  async handleNewLogs(result: INewLogResult) {
    try {
      const contractAddress = toChecksumAddress(result.address);
      const abi = this.ethereumService.getContractAbi(contractAddress);

      const { fromAddress, toAddress, amount } = decodeTransferEventLog(
        abi,
        result,
      );
      const find = intersectAddressArray(
        [fromAddress, toAddress],
        this.ethereumService.getAddressList,
      );

      if (find.length) {
        this.processTransactionBeforeStream({
          transactionHash: result.transactionHash,
          blockNumber: fromHexToString(result.blockNumber),
          from: fromAddress,
          to: toAddress,
          contractAddress,
          amount,
        });

        this.updateAddressBalance({
          from: fromAddress,
          to: toAddress,
          contractAddress,
        });

        this.logger.log(`Websocket receive log: ${result.transactionHash}`);
      }
    } catch ({ message }) {
      this.logger.error(`Error handle new log: ${message}`);
    }
  }

  async handleNewHead(result: INewHeadResult) {
    try {
      this.processNewHead(result);
      const latestBlockNum = fromHexToString(result.number);
      await this.processBlock(result.number);
      this.logger.log(`Websocket receive block number: ${latestBlockNum}`);
    } catch ({ message }) {
      this.logger.error(`Error handle new head: ${message}`);
    }
  }

  processNewHead(result: INewHeadResult) {
    try {
      const timestamp = result?.timestamp || '0x0';
      const latestBlockNum = fromHexToString(result.number);
      this.blockList.push({
        blockNumber: latestBlockNum,
        status: EConfirmation.UNCONFIRMED,
        timestamp: fromHexToNumber(timestamp) * 1000,
        toStream: false,
      });

      // check block whether confirmed
      while (this.blockList.length > 0) {
        const isConfirmedBlock =
          Number(latestBlockNum) - Number(this.blockList[0].blockNumber) >
          ETHEREUM_CONFIG.confirmationBlock;

        if (!isConfirmedBlock) break;

        const { toStream, blockNumber, timestamp } = this.blockList.shift();
        if (toStream) {
          this.redisService.streamEthBlock({
            blockNumber,
            timestamp,
            status: EConfirmation.CONFIRMED,
          });

          this.logger.log(`Stream confirmed block: ${blockNumber}`);
        }
      }
    } catch ({ message }) {
      this.logger.error(`Error process new head: ${message}`);
    }
  }

  private async processBlock(
    blockNum: string,
    isShowTransactionDetails = true,
  ) {
    // api call to get block details by block number
    const apiParams = {
      url: this.api,
      method: 'eth_getBlockByNumber',
      params: [blockNum, isShowTransactionDetails],
    };

    this.apiQueue.push({
      apiParams,
      callback: (params: IRpcGetBlockByNumberResponse) =>
        this.processBlockTransaction(params),
    });
  }

  private processBlockTransaction(blockTxn: IRpcGetBlockByNumberResponse) {
    try {
      const findAddrTxn = (blockTxn?.transactions || []).filter(
        ({ from, to }) => {
          const txnAddr = [];
          if (!!from) txnAddr.push(toChecksumAddress(from));
          if (!!to) txnAddr.push(toChecksumAddress(to));

          // filter out transaction with address that exists in redis list
          return Boolean(
            intersectAddressArray(txnAddr, this.ethereumService.getAddressList)
              .length,
          );
        },
      );

      if (findAddrTxn.length) {
        findAddrTxn.forEach(async ({ blockNumber, hash, value, from, to }) => {
          // update ETH balance for address that exists in block transaction and redis list
          this.updateAddressBalance({
            from,
            to,
            contractAddress: null,
          });

          // avoid streaming contract transaction
          const contractAddrList = this.ethereumService.getContractAddressList;
          const toAddr = toChecksumAddress(to);
          if (!contractAddrList.includes(toAddr)) {
            this.processTransactionBeforeStream({
              blockNumber: fromHexToString(blockNumber),
              transactionHash: hash,
              amount: fromHexToString(value),
            });
          }
        });
      }
    } catch ({ message }) {
      this.logger.error(`Error process block transaction: ${message}`);
    }
  }

  private processTransactionBeforeStream(params: IProcessTransaction) {
    const apiParams = {
      url: this.api,
      method: 'eth_getTransactionReceipt',
      params: [params.transactionHash],
    };

    this.apiQueue.push({
      apiParams,
      callback: (params: IStreamTransactionParams) =>
        this.streamTransaction(params),
      callbackParams: params,
    });
  }

  private updateAddressBalance({
    from,
    to,
    contractAddress,
  }: IUpdateAddressBalanceParams) {
    const _from = from ? toChecksumAddress(from) : null;
    const _to = to ? toChecksumAddress(to) : null;

    if (this.ethereumService.getAddressList.includes(_from)) {
      this.ethereumService.insertAddressToQueryBalanceList({
        address: _from,
        contractAddress,
      });
    }

    if (this.ethereumService.getAddressList.includes(_to)) {
      this.ethereumService.insertAddressToQueryBalanceList({
        address: _to,
        contractAddress,
      });
    }
  }

  private async streamTransaction(params: IStreamTransactionParams) {
    try {
      const index = this.blockList.findIndex(
        (block) => block.blockNumber === params.blockNumber,
      );
      this.blockList[index] = { ...this.blockList[index], toStream: true };
      const txnTimestamp = this.blockList[index].timestamp;

      const {
        transactionHash,
        from,
        to,
        contractAddress,
        amount,
        effectiveGasPrice,
        gasUsed,
        blockNumber,
        status,
      } = params;
      const streamTxn: ITransaction = {
        hash: transactionHash,
        fromAddress: toChecksumAddress(from),
        toAddress: toChecksumAddress(to),
        contractAddress: toChecksumAddress(contractAddress),
        amount,
        networkFee: this.calcGasFee(effectiveGasPrice, gasUsed),
        block: fromHexToString(blockNumber),
        status: fromHexToNumber(status),
        confirmation: EConfirmation.UNCONFIRMED,
        timestamp: txnTimestamp,
      };

      await this.redisService.streamEthTrans(streamTxn);
      this.logger.log(`Stream transaction hash ${params.transactionHash}`);
    } catch ({ message }) {
      this.logger.error(`Error stream transaction: ${message}`);
    }
  }

  async getEthBalance(addr: string) {
    try {
      const res = await this.rpcService.executeRpc({
        url: this.api,
        method: 'eth_getBalance',
        params: [addr, 'latest'],
      });
      return convertEthHexBalance(res.result);
    } catch ({ message }) {
      this.logger.error(message);
      return '';
    }
  }

  async isContractAddress(blockNum: number, address: string) {
    try {
      const hexBlockNum = toHex(blockNum);
      const code = await this.rpcService.executeRpc({
        url: this.api,
        method: 'eth_getCode',
        params: [address, hexBlockNum],
      });
      return code !== '0x';
    } catch ({ message }) {
      this.logger.error({ message });
      return 0;
    }
  }

  private calcGasFee(gasPriceInHex: string, gasUsedInHex: string) {
    const gasAmoung =
      fromHexToNumber(gasPriceInHex) * fromHexToNumber(gasUsedInHex);

    return gasAmoung.toString();
  }
}
