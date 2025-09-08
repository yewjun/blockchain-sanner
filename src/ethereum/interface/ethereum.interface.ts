import { Wallet } from 'ethers';
import { IKeyPairs } from 'src/crypto/interface/crypto.interface';

export interface IAddressKey extends IKeyPairs {
  ethWallet?: Wallet;
}

export interface IContractTransferEvent {
  contractAddress: string;
  abi?: Array<string>;
  blockNumber: number;
  fromAddress: string;
}

export interface IEventLog {
  data: string;
  topics: string[];
}

export interface IDecodedTransferLog {
  fromAddress: string;
  toAddress: string;
  amount: string;
}

export interface IAddressQueryBalance {
  address: string;
  contractAddress: string | null;
}
