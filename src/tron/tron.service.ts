import { Inject, Injectable } from '@nestjs/common';

import {
  COIN_TYPE,
  DEFAULT_WALLET_PATH,
} from 'src/crypto/constant/crypto.constant';
import { CryptoService } from 'src/crypto/crypto.service';
import {
  EChangePath,
  ECoinSymbol,
  EConfirmation,
} from 'src/crypto/enum/crypto.enum';
import {
  IBalance,
  ICreateWallet,
  ICryptoDerivativePath,
  IPathKeyPairs,
  ITransaction,
} from 'src/crypto/interface/crypto.interface';
import {
  IProcessTransaction,
  IStreamTransactionParams,
  ITronwebTransaction,
  IUpdateAddressBalanceParams,
} from './interface/tron.interface';
import { TRON_CONFIG } from './config/tron.config';
import {
  fromHexToNumber,
  fromHexToString,
  toChecksumAddress,
  tronwebInstance,
} from './utils/tron.utils';
import { RedisService } from 'src/redis/redis.service';
import { VaultService } from 'src/vault/vault.service';
import { RpcService } from 'src/rpc/rpc.service';
import { IApiQueue, IRpcGetBlockByNumberResponse } from 'src/rpc/rpc.interface';
import { intersectAddressArray, sleep } from 'src/utils';
import { TDerivativePathParams } from 'src/crypto/type/crypto.type';
import { TRX_COIN } from './constant/tron.constant';
import { toPower } from 'src/utils/number';

@Injectable()
export class TronService extends CryptoService {
  static coinSymbol = ECoinSymbol.TRX;
  static coinType = COIN_TYPE[TronService.coinSymbol].coinType;
  static testnetHost = 'https://nile.trongrid.io/jsonrpc';

  private apiKey = '';
  private tronWeb = null;
  private blockNum = null;
  private addrsList = [];
  private contractAddrsList = [];
  private blockList = [];
  private apiQueue: IApiQueue[] = [];
  private queryBalanceList = [];

  constructor(
    private readonly rpcService: RpcService,
    @Inject('vaultService') private readonly vaultService: VaultService,
    @Inject('redisService') private readonly redisService: RedisService,
  ) {
    super('TronService');
    this.apiKey = this.vaultService.getTrongridApiKey;
  }

  async init(mnemonicKey?: string) {
    const mnemonic = this.vaultService.getMnemonicCredentials || mnemonicKey;
    super.init(mnemonic);

    this.addrsList = await this.redisService.getTronAddrList();
    this.contractAddrsList = await this.redisService.getTronContractAddrList();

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

    this.initTronWeb();
    this.initDefaultWallet();
    this.initBlockScan();
    this.initContractListener();
    this.runInterval();
  }

  private initDefaultWallet() {
    this.createWallet(DEFAULT_WALLET_PATH);
  }

  private initContractListener() {
    this.contractAddrsList.forEach(async (address) => {
      try {
        const contract = await this.tronWeb.contract().at(address);
        contract.Transfer().watch((err, event) => {
          try {
            if (err) throw new Error(`Error watcher transfer event: ${err}`);

            const { block, contract, transaction, result } = event;
            const { from, to, value } = result;
            const find = intersectAddressArray(
              [toChecksumAddress(from), toChecksumAddress(to)],
              this.addrsList,
            );

            if (find.length) {
              this.processTransactionBeforeStream({
                transactionHash: '0x' + transaction,
                blockNumber: block.toString(),
                from,
                to,
                contractAddress: contract,
                amount: value,
              });

              this.updateAddressBalance({
                from,
                to,
                contractAddress: contract,
              });

              this.logger.log(`Transfer watcher receive event: ${transaction}`);
            }
          } catch ({ message }) {
            this.logger.error(`Error contract watcher ${contract}: ${message}`);
          }
        });
      } catch ({ message }) {
        this.logger.error(`Error initialize contract listener: ${message}`);
      }
    });
  }

  private initTronWeb() {
    this.tronWeb = tronwebInstance(this.apiKey);
  }

  private initBlockScan() {
    setInterval(() => {
      this.getBlockNumber().then(async (latestBlockNum) => {
        this.logger.log(`Block count: ${latestBlockNum}, ${this.blockNum}`);
        let currentBlockNum = this.blockNum;
        this.blockNum = latestBlockNum;
        if (currentBlockNum && currentBlockNum !== latestBlockNum) {
          for (
            let block = ++currentBlockNum;
            block <= latestBlockNum;
            block++
          ) {
            this.processBlock(block.toString());
          }
        }
      });
    }, TRON_CONFIG.blockScanInterval);
  }

  private runInterval() {
    setInterval(async () => {
      if (this.apiQueue.length) {
        try {
          await sleep(TRON_CONFIG.stepBack);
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

      if (this.queryBalanceList.length) {
        try {
          await sleep(TRON_CONFIG.stepBack);
          const addresses = this.queryBalanceList.splice(0, 9);
          for (const { address, contractAddress } of addresses) {
            let balance: string;
            if (contractAddress === null) {
              balance = await this.getAccountBalance(address);
            } else {
              balance = await this.getTokenBalance(address, contractAddress);
            }

            this.streamBalance({
              address: toChecksumAddress(address),
              balance,
              contractAddress: toChecksumAddress(contractAddress),
            });
          }
        } catch ({ message }) {
          this.logger.error(message);
        }
      }
    }, TRON_CONFIG.apiInterval);
  }

  public createKeyPairs(params: TDerivativePathParams): IPathKeyPairs {
    const { account, isHarden = true } = params;
    const derivePathParams: ICryptoDerivativePath = {
      ...params,
      change: params?.change || EChangePath.EXTERNAL,
      coinType: TronService.coinType,
    };

    if (isHarden) {
      derivePathParams.coinType = `${TronService.coinType}'`;
      derivePathParams.account = `${account}'`;
    }

    return this.deriveKeyFromPath(derivePathParams);
  }

  public getAddress(privateKey: string) {
    this.tronWeb.setPrivateKey(privateKey);
    return this.tronWeb.defaultAddress.base58;
  }

  public createWallet(params: TDerivativePathParams): ICreateWallet {
    const pathKey = this.createKeyPairs(params);
    const address = this.getAddress(pathKey.privateKey);
    this.addrsList.push(address);
    return {
      ...pathKey,
      address,
    };
  }

  async getTokenBalance(address: string, contractAddress: string) {
    const { toDecimal } = this.tronWeb;
    const contract = await this.tronWeb.contract().at(contractAddress);
    return toDecimal(await contract.balanceOf(address).call());
  }

  public async getBlockNumber() {
    const apiParams = {
      url: TronService.testnetHost,
      method: 'eth_blockNumber',
      params: [],
    };

    const response = await this.rpcService.executeRpc(apiParams);
    return fromHexToNumber(response);
  }

  public async getAccountBalance(address: string) {
    const apiParams = {
      url: TronService.testnetHost,
      method: 'eth_getBalance',
      params: [address, 'latest'],
    };

    const response = await this.rpcService.executeRpc(apiParams);
    return fromHexToString(response);
  }

  private async processBlock(
    blockNum: string,
    isShowTransactionDetails = true,
  ) {
    // api call to get block details by block number
    const apiParams = {
      url: TronService.testnetHost,
      method: 'eth_getBlockByNumber',
      params: [blockNum, isShowTransactionDetails],
    };

    this.apiQueue.push({
      apiParams,
      callback: (params: IRpcGetBlockByNumberResponse) => {
        this.processNewHead(params);
        this.processBlockTransaction(params);
      },
    });
  }

  private processNewHead(result: IRpcGetBlockByNumberResponse) {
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
          TRON_CONFIG.confirmationBlock;

        if (!isConfirmedBlock) break;

        const { toStream, blockNumber, timestamp } = this.blockList.shift();
        if (toStream) {
          this.redisService.streamTronBlock({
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

  private processBlockTransaction(blockTxn: IRpcGetBlockByNumberResponse) {
    try {
      const findAddrTxn = (blockTxn?.transactions || []).filter(
        ({ from, to }) => {
          // filter out transaction with address that exists in redis list
          const txnAddr = [toChecksumAddress(from), toChecksumAddress(to)];
          return Boolean(intersectAddressArray(txnAddr, this.addrsList).length);
        },
      );

      if (findAddrTxn.length) {
        findAddrTxn.forEach(async ({ blockNumber, hash, value, from, to }) => {
          // update TRX balance for address that exists in block transaction and redis list
          this.updateAddressBalance({
            from,
            to,
            contractAddress: null,
          });

          // avoid streaming contract transaction
          const toAddr = toChecksumAddress(to);
          if (!this.contractAddrsList.includes(toAddr)) {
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
      url: TronService.testnetHost,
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

  private async calcNetworkFee(params: IStreamTransactionParams) {
    try {
      const { transactionHash, cumulativeGasUsed, effectiveGasPrice } = params;

      // calculate energy consumed as gas fee
      const energy =
        fromHexToNumber(cumulativeGasUsed) * fromHexToNumber(effectiveGasPrice);
      const energyFee = energy / toPower(TRX_COIN.decimals); // in TRX

      // calculate bandwidth consumed as gas fee
      const unitPrice = 0.001; // unit price per bandwidth in TRX
      const MAX_RESULT_TXN_SIZE = 64; // max result size in transaction (bytes)
      const protobufLen = 5; // protobuf LEN typed tag and len-prefix (bytes)
      const hash = transactionHash.slice(2); // remove 0x
      const { signature, raw_data_hex } = await this.getTransaction(hash);
      const txnByteLength =
        Buffer.from(raw_data_hex, 'hex').byteLength +
        Buffer.from(signature[0], 'hex').byteLength +
        MAX_RESULT_TXN_SIZE +
        protobufLen;
      const bandwidthFee = txnByteLength * unitPrice;

      const networkFee = Math.floor(
        (energyFee + bandwidthFee) * toPower(TRX_COIN.decimals),
      );

      return networkFee.toString();
    } catch ({ message }) {
      this.logger.error(`Error process block transaction: ${message}`);
      return undefined;
    }
  }

  private async streamTransaction(params: IStreamTransactionParams) {
    try {
      await sleep(1000);
      const index = this.blockList.findIndex(
        (block) => block.blockNumber === params.blockNumber,
      );

      // update block list to stream confirmed block
      let txnTimestamp = null;
      if (index > -1) {
        this.blockList[index] = { ...this.blockList[index], toStream: true };
        txnTimestamp = this.blockList[index].timestamp || null;

        // retry get timestamp from block list
        if (txnTimestamp === null) {
          await sleep(TRON_CONFIG.stepBack);
          txnTimestamp = this.blockList[index].timestamp;
        }
      }

      const networkFee = await this.calcNetworkFee(params);

      const hash = params.transactionHash.slice(2); // remove 0x
      const blockNum = fromHexToString(params.blockNumber);
      const streamTxn: ITransaction = {
        hash,
        fromAddress: toChecksumAddress(params.from),
        toAddress: toChecksumAddress(params.to),
        contractAddress: toChecksumAddress(params?.contractAddress),
        amount: params.amount,
        networkFee,
        block: blockNum,
        status: fromHexToNumber(params.status),
        confirmation: EConfirmation.UNCONFIRMED,
        timestamp: txnTimestamp,
      };

      await this.redisService.streamTronTrans(streamTxn);
      this.logger.log(`Stream transaction hash ${hash}`);

      // handle transaction that received after block confirmed and removed from block list
      if (index === -1) {
        const isConfirmed =
          Number(this.blockNum) - fromHexToNumber(params.blockNumber) >
          TRON_CONFIG.confirmationBlock;

        if (isConfirmed) {
          this.redisService.streamTronBlock({
            blockNumber: blockNum,
            timestamp: txnTimestamp,
            status: EConfirmation.CONFIRMED,
          });

          this.logger.log(`Stream confirmed block: ${blockNum}`);
        }
      }
    } catch ({ message }) {
      this.logger.error(`Error stream transaction: ${message}`);
    }
  }

  private streamBalance(_balance: IBalance) {
    const { address, balance, contractAddress } = _balance;
    this.redisService.streamTronBalance(_balance);
    this.logger.log(`Stream balance: ${address} ${balance} ${contractAddress}`);
  }

  private updateAddressBalance({
    from,
    to,
    contractAddress,
  }: IUpdateAddressBalanceParams) {
    if (this.addrsList.includes(toChecksumAddress(from))) {
      this.queryBalanceList.push({
        address: from,
        contractAddress,
      });
    }

    if (this.addrsList.includes(toChecksumAddress(to))) {
      this.queryBalanceList.push({
        address: to,
        contractAddress,
      });
    }
  }

  public async getTransaction(hash: string): Promise<ITronwebTransaction> {
    return this.tronWeb.trx.getTransaction(hash);
  }

  /**
   * 
   *  Withdrawal function
   *  async withdraw({ fromPrivateKey, toAddress, amount }: ITronWithdraw) {
        this.tronWeb.setPrivateKey(fromPrivateKey);
        const { defaultAddress, transactionBuilder, trx, toSun } = this.tronWeb;
        const fromAddress = defaultAddress.base58;
        const amountSun = toSun(amount);
        const trxBuilder = await transactionBuilder.sendTrx(
          toAddress,
          amountSun,
          fromAddress,
        );
        const signTrx = await trx.sign(trxBuilder, fromPrivateKey);
        const broadcastTrx = await trx.sendRawTransaction(signTrx);
        const { txid } = broadcastTrx;

        const txidCompletePromise = new Promise((resolve, reject) => {
          setTimeout(async () => {
            resolve(await this.handleTxidResult(txid, reject));
          }, TRON_CONFIG.blockProcessTime);
        });

        await txidCompletePromise;
      }

      private async handleTxidResult(txid: string, reject) {
        try {
          const trxInfo = await this.tronWeb.trx.getTransaction(txid);
          const trxStatus = trxInfo.ret[0].contractRet;
          const { blockNumber: trxBlockNum } =
            await this.tronWeb.trx.getUnconfirmedTransactionInfo(txid);

          let confirmed = false;
          while (!confirmed) {
            const blockConfirmPromise: Promise<number> = new Promise(
              (resolve, reject) => {
                setTimeout(async () => {
                  resolve(await this.getLatestBlockNumber(reject));
                }, TRON_CONFIG.blockProcessTime * 10);
              },
            );
            const latestBlockNum: number = await blockConfirmPromise;
            if (latestBlockNum - trxBlockNum >= 20 && trxStatus === 'SUCCESS') {
              confirmed = true;
            }
          }

          return trxInfo;
        } catch (err) {
          reject(err.message);
        }
      }

      private async getLatestBlockNumber(reject): Promise<number> {
        try {
          const { block_header } = await this.tronWeb.trx.getCurrentBlock();
          return block_header.raw_data.number;
        } catch (err) {
          reject(err.message);
        }
      }
   */
}
