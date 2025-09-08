import { EChangePath, ECoinSymbol, ECoinTestnet } from '../enum/crypto.enum';
import { ICoinType } from '../interface/crypto.interface';
import { TCoinType } from '../type/crypto.type';

export const COIN_TYPE: Record<TCoinType, ICoinType> = {
  [ECoinSymbol.ETH]: {
    coinType: '60',
    symbol: ECoinSymbol.ETH,
    coin: 'Ether',
    pathComponent: '0x8000003c',
  },
  [ECoinSymbol.TRX]: {
    coinType: '195',
    symbol: ECoinSymbol.TRX,
    coin: 'Tron',
    pathComponent: '0x800000c3',
  },
  [ECoinTestnet.TESTNET]: {
    coinType: '1',
    symbol: '',
    coin: 'Testnet (all coins)',
    pathComponent: '0x80000001',
  },
};

export const DEFAULT_WALLET_PATH = {
  account: '0',
  change: EChangePath.EXTERNAL,
  index: '0',
};

// for TronLink
// export const MNEMONIC =
//   'quote beef stool tone talk ocean empty reveal video scissors black sustain';

// for Metamask
export const MNEMONIC =
  'farm vote blame venue elephant hundred work brick dilemma eye damage wage';
