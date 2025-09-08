import { Logger } from '@nestjs/common';
import { validateMnemonic, mnemonicToSeedSync } from 'bip39';

import HDKey, { fromExtendedKey, fromMasterSeed } from 'hdkey';
import { EPurpose } from './enum/crypto.enum';
import {
  ICryptoDerivativePath,
  IPathKeyPairs,
} from './interface/crypto.interface';

export class CryptoService {
  public logger: Logger;
  public seedHex: string;
  public hdKey: HDKey;
  private purpose: EPurpose = EPurpose.BIP44;

  constructor(protected readonly serviceName: string) {
    this.logger = new Logger(serviceName);
  }

  init(mnemonicKey: string) {
    this.mnemonicValidation(mnemonicKey);
    this.mnemonicToSeed(mnemonicKey);
    this.getHdKeyFromSeed();
  }

  private mnemonicValidation(mnemonic: string) {
    if (!validateMnemonic(mnemonic)) {
      // Generate a random mnemonic (uses crypto.randomBytes under the hood), defaults to 128-bits of entropy
      // return generateMnemonic();
      this.logger.error(`Error invalid mnemonic phrase`);
      throw new Error('Invalid mnemonic phrase');
    }
    return true;
  }

  private mnemonicToSeed(mnemonic: string) {
    if (!mnemonic) throw new Error('Mnemonic not found');
    const seed = mnemonicToSeedSync(mnemonic);
    this.seedHex = seed.toString('hex');
  }

  private getHdKeyFromSeed() {
    if (!this.seedHex) throw new Error('Seed not found');
    this.hdKey = fromMasterSeed(Buffer.from(this.seedHex, 'hex'));
  }

  /*
        Derivative path notes
        master / purpose’ / coin type’ / account’ / change (external/internal) / address index
        example: m/0’/0’/0’/0/0
    */
  deriveKeyFromPath(params: ICryptoDerivativePath): IPathKeyPairs {
    const { coinType, account, change, index, isHarden = true } = params;
    const purpose = isHarden ? `${this.purpose}'` : this.purpose;
    const path = `m/${purpose}/${coinType}/${account}/${change}/${index}`;

    const { privateExtendedKey, publicExtendedKey } = this.hdKey.derive(path);

    const { privateKey } = fromExtendedKey(privateExtendedKey);
    const { publicKey } = fromExtendedKey(publicExtendedKey);

    return {
      derivePath: path,
      privateKey: privateKey.toString('hex'),
      publicKey: publicKey.toString('hex'),
    };
  }

  get getMasterPrivateExtendedKey() {
    return this.hdKey.privateExtendedKey;
  }

  get getMasterPublicExtendedKey() {
    return this.hdKey.publicExtendedKey;
  }
}
