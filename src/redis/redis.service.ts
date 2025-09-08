import { Inject, Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import {
  IBalance,
  IBlockNumber,
  ITransaction,
} from 'src/crypto/interface/crypto.interface';
import {
  ETH_CONTRACT_ADDRESS,
  ETH_DEFAULT_USER_ADDRESS,
} from 'src/ethereum/constant/ethereum.constant';
import {
  TRON_CONTRACT_ADDRESS,
  TRON_DEFAULT_USER_ADDRESS,
} from 'src/tron/constant/tron.constant';
import { VaultService } from 'src/vault/vault.service';

export enum ERedisStreamKey {
  CRYPTO_WALLET = 'STREAM-CRYPTO-WALLET',
}

export enum ERedisStreamField {
  TRON_TXN = 'STREAM:TXN:TRON',
  ETH_TXN = 'STREAM:TXN:ETH',
  TRON_BAL = 'STREAM:BAL:TRON',
  ETH_BAL = 'STREAM:BAL:ETH',
  TRON_BLK = 'STREAM:BLK:TRON',
  ETH_BLK = 'STREAM:BLK:ETH',
}

export enum ERedisListKey {
  TRON_ADDR = 'LIST:ADDR:TRON',
  ETH_ADDR = 'LIST:ADDR:ETH',
  TRON_CONTRACT_ADDR = 'LIST:ADDR:TRON:CONTRACT',
  ETH_CONTRACT_ADDR = 'LIST:ADDR:ETH:CONTRACT',
}

@Injectable()
export class RedisService {
  private logger = new Logger('RedisService');
  private redisClient = null;
  private _env = process.env.PROJECT_ENV || 'dev';

  constructor(
    @Inject('vaultService') private readonly vaultService: VaultService,
  ) {
    if (this._env === 'dev') {
      this.redisClient = new Redis();
    } else {
      const config = this.vaultService.getRedisCredentials;
      this.redisClient = new Redis({
        host: config.redisCryptoWalletHost,
        port: Number(config.redisCryptoWalletPort),
        db: Number(config.redisCryptoWalletDatabase),
      });
    }

    this.redisClient.on('connect', () =>
      this.logger.log('Redis Client Connected'),
    );

    this.redisClient.on('ready', () => this.logger.log('Redis Client Ready'));

    this.redisClient.on('close', () => this.logger.log('Redis Client Closed'));

    this.redisClient.on('error', (err) =>
      this.logger.error('Redis Client Error', err),
    );
  }

  private addStream(
    key: ERedisStreamKey,
    field: ERedisStreamField,
    value: string,
  ) {
    this.redisClient.xadd(key, '*', field, value);
  }

  public async streamTronTrans(value: ITransaction) {
    this.addStream(
      ERedisStreamKey.CRYPTO_WALLET,
      ERedisStreamField.TRON_TXN,
      JSON.stringify(value),
    );
  }

  public async streamEthTrans(value: ITransaction) {
    this.addStream(
      ERedisStreamKey.CRYPTO_WALLET,
      ERedisStreamField.ETH_TXN,
      JSON.stringify(value),
    );
  }

  public async streamTronBalance(value: IBalance) {
    this.addStream(
      ERedisStreamKey.CRYPTO_WALLET,
      ERedisStreamField.TRON_BAL,
      JSON.stringify(value),
    );
  }

  public async streamEthBalance(value: IBalance) {
    this.addStream(
      ERedisStreamKey.CRYPTO_WALLET,
      ERedisStreamField.ETH_BAL,
      JSON.stringify(value),
    );
  }

  public async streamTronBlock(value: IBlockNumber) {
    this.addStream(
      ERedisStreamKey.CRYPTO_WALLET,
      ERedisStreamField.TRON_BLK,
      JSON.stringify(value),
    );
  }

  public async streamEthBlock(value: IBlockNumber) {
    this.addStream(
      ERedisStreamKey.CRYPTO_WALLET,
      ERedisStreamField.ETH_BLK,
      JSON.stringify(value),
    );
  }

  public async readStream() {
    return this.redisClient.xread([
      'STREAMS',
      ERedisStreamKey.CRYPTO_WALLET,
      0,
    ]);
  }

  private rangeAddressList(keyName: ERedisListKey): Promise<string[]> {
    return this.redisClient.lrange(keyName, 0, -1);
  }

  public async getTronAddrList() {
    return this._env === 'dev'
      ? TRON_DEFAULT_USER_ADDRESS
      : await this.rangeAddressList(ERedisListKey.TRON_ADDR);
  }

  public async getTronContractAddrList() {
    return this._env === 'dev'
      ? [TRON_CONTRACT_ADDRESS.NILE_USDT]
      : await this.rangeAddressList(ERedisListKey.TRON_CONTRACT_ADDR);
  }

  public async getEthAddrList() {
    return this._env === 'dev'
      ? ETH_DEFAULT_USER_ADDRESS
      : await this.rangeAddressList(ERedisListKey.ETH_ADDR);
  }

  public async getEthContractAddrList() {
    return this._env === 'dev'
      ? [ETH_CONTRACT_ADDRESS.GOERLI_USDT]
      : await this.rangeAddressList(ERedisListKey.ETH_CONTRACT_ADDR);
  }

  async pushList(keyName: ERedisStreamKey | ERedisListKey, item: string) {
    this.redisClient.lpush(keyName, item);
  }

  public async delete(keyName: ERedisStreamKey | ERedisListKey) {
    this.redisClient.del(keyName);
  }
}
