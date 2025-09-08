import TronWeb from 'tronweb';
import { IKeyPairs, ITransaction } from 'src/crypto/interface/crypto.interface';
import { EContractType } from '../enum/tron.enum';
import { TTokenBalance } from '../type/tron.type';

export interface ITronWallet extends IKeyPairs {
  tronWeb?: TronWeb;
  address?: string;
}

export interface ITronWithdraw {
  fromPrivateKey: string;
  toAddress: string;
  amount: string;
}

export interface ITronWithdrawByContract extends ITronWithdraw {
  contractAddress: string;
}

export interface IBlockStaticResponse {
  last_day_block_count: number;
  last_day_burn: number;
  last_day_pay: number;
  last_day_total_burn: number;
  whole_block_count: number;
  whole_pay: number;
}

export interface ITokenInfo {
  name: string;
  symbol?: string;
  decimals: number;
  tokenType: string;
  contract_address?: string;
}

export interface ITransactionByHash {
  hash: string;
  confirmations: number;
  block: number;
  ownerAddress: string;
  timestamp: number;
  contractType: EContractType;
  trigger_info: ITriggerContractInfo;
  tokenTransferInfo: ITokenTransferInfo;
  contractRet: string;
}

export interface ITriggerContractInfo {
  parameter: ITriggerContractParam;
  contract_address: string;
}

export interface ITriggerContractParam {
  amount: number;
  recipient: string;
}

export interface ITokenTransferInfo {
  name: string;
  symbol: string;
  decimals: number;
  tokenType: string;
  contract_address: string;
}

export interface IBlockTokenInfo {
  tokenName: string;
  tokenDecimal: number;
  tokenType: string;
}

export interface IBlockTransaction {
  ownerAddress: string;
  toAddress: string;
  hash: string;
  block: number;
  timestamp: number;
  amount: string;
  tokenInfo: IBlockTokenInfo;
  contractType: EContractType;
  contractData: Record<string, string>;
  result: string;
}

export interface IAccountTokenBalance {
  tokenId: string;
  tokenName: string;
  tokenDecimal: number;
  tokenAbbr: string;
  tokenType: string;
  amount: string;
  quantity: string;
  balance: string;
}

export interface IAccountToken {
  [tokenId: string]: TTokenBalance;
}

export interface ITransactionByBlockNumber {
  contractMap: IContractMap;
  blockTxns: IBlockTransaction[];
}

export interface ITransactionFromBlock extends ITransaction {
  address: string;
}

export interface IAddressToTransaction {
  [address: string]: ITransaction[];
}

export interface IContractMap {
  [address: string]: boolean;
}

export interface IAddressBalance {
  [address: string]: IAccountToken;
}

export interface IContractTokenBalance {
  contractAddress: string;
  tokenName: string;
  tokenDecimal: number;
  tokenAbbr: string;
  tokenType: string;
  amount: string;
  quantity: string;
  balance: string;
}

export interface IProcessTransaction {
  transactionHash: string;
  blockNumber: string;
  from?: string;
  to?: string;
  contractAddress?: string;
  amount?: string;
  cumulativeGasUsed?: string;
  effectiveGasPrice?: string;
}

export interface IStreamTransactionParams
  extends IProcessTransaction,
    ITronwebTransaction {
  status: string;
}

export interface IUpdateAddressBalanceParams {
  from?: string;
  to?: string;
  contractAddress: string | null;
}

export interface ITronwebTransaction {
  signature: string[];
  raw_data_hex: string;
}
