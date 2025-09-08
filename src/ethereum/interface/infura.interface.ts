export interface INewSubscriptionResponse {
  id: string;
  jsonrpc: string;
  result: string;
}

export interface ISubscribeParamResponse {
  jsonrpc: string;
  method: string;
  params: ISubscribeParam;
}

export interface ISubscribeParam {
  subscription: string;
  result: INewHeadResult | INewLogResult;
}

export interface INewHeadResult {
  number: string;
  timestamp: string;
}

export interface INewLogResult {
  blockNumber: string;
  transactionHash: string;
  address: string;
  data: string;
  topics: string[];
}

export interface IProcessTransaction {
  transactionHash: string;
  blockNumber: string;
  from?: string;
  to?: string;
  contractAddress?: string;
  amount?: string;
}

export interface IStreamTransactionParams extends IProcessTransaction {
  from: string;
  to: string;
  amount: string;
  status: string;
  effectiveGasPrice: string;
  gasUsed: string;
}

export interface IUpdateAddressBalanceParams {
  from?: string;
  to?: string;
  contractAddress: string | null;
}
