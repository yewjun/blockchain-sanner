export interface IExecuteRpcParams {
  url: string;
  method: string;
  params: Array<string | boolean> | Array<Record<string, string>>;
  option?: Record<string, string>;
}

export interface IPostResponse {
  data?: IExecuteRpcResponse;
}

export interface IExecuteRpcResponse {
  jsonrpc: string;
  id: number;
  result: any;
  error?: Error;
}

export interface IRpcGetBlockByNumberResponse {
  transactions: IRpcBlockTransaction[];
  timestamp: string;
  number: string;
}

export interface IRpcBlockTransaction {
  from: string;
  to: string;
  blockNumber: string;
  hash: string;
  value: string;
}

export interface IApiQueue {
  apiParams: IExecuteRpcParams;
  callback: (response: any) => void | Promise<void>;
  callbackParams?: any;
}
