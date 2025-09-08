import { EChain, ECoinSymbol, ECoinTestnet } from '../enum/crypto.enum';
import { IDerivativePath } from '../interface/crypto.interface';

export type TCoinType = ECoinSymbol | ECoinTestnet;

export type TAddressIndex = number;

export type TChain = EChain.TRON | EChain.ETHEREUM;

export type TDerivativePathParams = Omit<IDerivativePath, 'coinType'>;
