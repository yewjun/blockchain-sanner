import { Injectable, Logger } from '@nestjs/common';
import * as NodeVault from 'node-vault';
import * as fs from 'fs';
import {
  ETHERSCAN_API_KEY,
  INFURA_API_KEY,
} from 'src/ethereum/config/ethereum.config';
import { TRONGRID_API_KEY } from 'src/tron/config/tron.config';

interface IRedisVaultConfig {
  redisCryptoWalletHost: string;
  redisCryptoWalletPort: string;
  redisCryptoWalletDatabase: string;
}

@Injectable()
export class VaultService {
  private logger = new Logger('VaultService');
  private _env = process.env.PROJECT_ENV || 'dev';
  private vaultClient: NodeVault.client;
  private vaultData: Record<string, string>;

  static vaultUrl =
    process.env.VAULT_URL || 'https://vault-non-prod.devops.k8ns.net';
  static vaultPath = 'mpg_config/data/mpg-crypto-wallet/';
  static vaultApiVersion = process.env.API_VERSION || 'v1';
  static appName = process.env.APP_NAME || 'mpg-crypto-wallet';
  static mountPoint = 'kubernetes-mpg-';

  constructor() {
    VaultService.vaultPath = VaultService.vaultPath.concat(this._env);
    VaultService.mountPoint = VaultService.mountPoint.concat(this._env);
  }

  public async init() {
    if (this._env === 'dev') return null;

    //reading jwt token from serviceaccount file.
    let jwt: string;
    const fileName = '/run/secrets/kubernetes.io/serviceaccount/token';
    const fileType = 'utf8';

    try {
      jwt = fs.readFileSync(fileName, fileType);
    } catch (err) {
      this.logger.error(err);
      throw new Error('error reading service account token');
    }

    //connecting to vault via k8 login auth method
    this.vaultClient = NodeVault({
      apiVersion: VaultService.vaultApiVersion,
      endpoint: VaultService.vaultUrl,
      token: '1234', // optional client token; can be fetched after valid initialization of the server
    });

    this.vaultData = await this.vaultClient
      .kubernetesLogin({
        role: VaultService.appName,
        jwt,
        mount_point: VaultService.mountPoint,
      })
      .then((res) => console.log('login successfully: ', res))
      .then(() => this.vaultClient.read(VaultService.vaultPath))
      .then((res) => {
        return res.data.data;
      })
      .catch(({ message }) => {
        this.logger.error(message);
        throw new Error('Error connecting vault');
      });
  }

  get getMnemonicCredentials() {
    if (this._env === 'dev') return null;

    return this.vaultData?.mnemonic || '';
  }

  get getRedisCredentials(): IRedisVaultConfig {
    if (this._env === 'dev') return null;

    return {
      redisCryptoWalletHost: this.vaultData?.redisCryptoWalletHost || '',
      redisCryptoWalletPort: this.vaultData?.redisCryptoWalletPort || '',
      redisCryptoWalletDatabase:
        this.vaultData?.redisCryptoWalletDatabase || '',
    };
  }

  get getEtherscanApiKey(): string {
    if (this._env === 'dev') return ETHERSCAN_API_KEY;

    return this.vaultData?.etherscanApiKey || '';
  }

  get getInfuraApiKey(): string {
    if (this._env === 'dev') return INFURA_API_KEY;

    return this.vaultData?.infuraApiKey || '';
  }

  get getTrongridApiKey(): string {
    if (this._env === 'dev') return TRONGRID_API_KEY;

    return this.vaultData?.trongridApiKey || '';
  }
}
