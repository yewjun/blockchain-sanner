import { ITransaction } from 'src/crypto/interface/crypto.interface';
import { IAccountTokenBalance } from '../interface/tron.interface';

export type TAddressToTransactions = Record<string, ITransaction[]>;

export type TTokenBalance = Omit<IAccountTokenBalance, 'tokenId'>;
