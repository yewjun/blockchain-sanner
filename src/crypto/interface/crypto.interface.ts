import { EChangePath, ECoinSymbol, EConfirmation } from '../enum/crypto.enum';

export interface ICoinType {
  coinType: string;
  symbol: ECoinSymbol | string;
  coin: string;
  pathComponent: string;
}

export interface IDerivativePath {
  coinType: string;
  account: string;
  index: string;
  change?: EChangePath;
  isHarden?: boolean;
}

export interface ICryptoDerivativePath extends IDerivativePath {
  change: EChangePath;
}

export interface IPathKeyPairs extends IKeyPairs {
  derivePath: string;
}

export interface IKeyPairs {
  privateKey: string;
  publicKey: string;
}

export interface IContractDetails {
  address: string;
  decimals: number;
  symbol: string;
}

export interface ICreateWallet {
  address: string;
  derivePath: string;
  publicKey: string;
  privateKey: string;
}

export interface IBalance {
  address: string;
  balance: string;
  contractAddress: string | null;
}

export interface IBlockNumber {
  blockNumber: string;
  timestamp: string;
  status: EConfirmation;
}

export interface ITransaction {
  hash: string;
  fromAddress: string;
  toAddress: string;
  contractAddress?: string;
  amount: string;
  networkFee: string;
  block: string;
  status: number | string;
  confirmation: string;
  timestamp?: number;
}
