export const getAccountInfo = (api: string, addr: string) =>
  `${api}/api/account?address=${addr}`;

export const getTransaction = (api: string, addr: string) =>
  `${api}/transaction?sort=-timestamp&count=true&address=${addr}`;

export const getTransactionByBlockNumber = (
  api: string,
  blockNum: number,
  start: number,
  limit: number,
) =>
  `${api}/transaction?sort=-timestamp&count=true&start=${start}&limit=${limit}&block=${blockNum}`;

export const getTokenTransaction = (
  api: string,
  addr: string,
  contract: string,
) =>
  `${api}/token_trc20/transafer?contract_address=${contract}&relatedAddress=${addr}`;

export const getTransactionByHash = (api: string, hash: string) =>
  `${api}/transaction-info?hash=${hash}`;

export const getTokenBalance = (api: string, addr: string, contract: string) =>
  `${api}/token_trc20/holders?contract_address=${contract}&holder_address=${addr}`;

export const getBlockStatistic = (api: string) => `${api}/block/statistic`;

export const getBlock = (api: string) =>
  `${api}/block?sort=-number&limit=20&count=true&start=0&start_timestamp=&end_timestamp=`;

export const getBlockByNumber = (api: string, blockNum: number) =>
  `${api}/block?sort=-number&limit=1&count=true&number=${blockNum}`;

export const getAccounTokens = (api: string, addr: string) =>
  `${api}/account/tokens?address=${addr}&start=0&limit=20&hidden=0&show=0&sortType=0&sortBy=0&token=&assetType=1`;
