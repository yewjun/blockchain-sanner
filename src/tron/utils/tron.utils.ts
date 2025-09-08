/* eslint-disable @typescript-eslint/no-var-requires */
import { EConfirmation } from 'src/crypto/enum/crypto.enum';
import { ITransaction } from 'src/crypto/interface/crypto.interface';
import { TRON_NODE } from '../config/tron.config';
import { TRON_TESTNET } from '../constant/tron.constant';
import {
  IAccountToken,
  IAccountTokenBalance,
  IBlockTransaction,
  IContractMap,
  IContractTokenBalance,
  ITransactionByHash,
} from '../interface/tron.interface';

const TronWeb = require('tronweb');

const tronweb = tronwebInstance();

export function tronwebInstance(apiKey?: string) {
  const { FULL_NODE, SOLIDITY_NODE, EVENT_SERVER, API_KEY } =
    TRON_TESTNET[TRON_NODE];
  const HttpProvider = TronWeb.providers.HttpProvider;

  return new TronWeb({
    fullNode: new HttpProvider(FULL_NODE),
    solidityNode: new HttpProvider(SOLIDITY_NODE),
    eventServer: new HttpProvider(EVENT_SERVER),
    headers: { 'TRON-PRO-API-KEY': apiKey || API_KEY },
  });
}

export function createTransactionByBlockTxn(
  txn: IBlockTransaction,
): ITransaction {
  const {
    ownerAddress,
    toAddress,
    hash,
    block,
    timestamp,
    amount,
    contractData,
    result,
  } = txn;

  return {
    hash,
    fromAddress: ownerAddress,
    toAddress,
    contractAddress: contractData?.contract_address || undefined,
    amount,
    networkFee: '',
    block: block.toString(),
    status: result,
    confirmation: EConfirmation.UNCONFIRMED,
    timestamp,
  };
}

export function createTransactionByTxnHash(
  txn: ITransactionByHash,
): ITransaction {
  const { hash, block, ownerAddress, timestamp, trigger_info, contractRet } =
    txn;

  return {
    hash,
    fromAddress: ownerAddress,
    toAddress: trigger_info?.parameter?.recipient || null,
    contractAddress: trigger_info?.contract_address || null,
    amount: trigger_info?.parameter?.amount.toString() || '0',
    networkFee: '',
    block: block.toString(),
    status: contractRet,
    confirmation: EConfirmation.UNCONFIRMED,
    timestamp,
  };
}

export function createTokenBalance(
  tokens: IAccountTokenBalance[],
): IAccountToken {
  const tokenBalance: IAccountToken = {};
  tokens.forEach((token: IAccountTokenBalance) => {
    const {
      tokenId,
      tokenName,
      tokenDecimal,
      tokenAbbr,
      tokenType,
      amount,
      quantity,
      balance,
    } = token;
    Object.assign(tokenBalance, {
      [tokenId]: {
        tokenName,
        tokenDecimal,
        tokenAbbr,
        tokenType,
        amount,
        quantity,
        balance,
      },
    });
  });
  return tokenBalance;
}

export function filterContractMap(input: IContractMap): string[] {
  return (
    Object.keys(input).reduce((acc: string[], cur: string) => {
      if (!input[cur]) return [...acc, cur];
      return acc;
    }, []) ?? []
  );
}

export function filterBalanceByConfirmedAddr(
  balance: IAccountToken,
  confirmedTransaction: ITransaction[],
): IContractTokenBalance[] {
  const tokenList = new Set([]);
  confirmedTransaction.forEach(({ contractAddress }) => {
    let tokenAddr = '_';
    if (!(contractAddress === undefined)) tokenAddr = contractAddress;
    tokenList.add(tokenAddr);
  });

  return Object.keys(balance)
    .map((token) => ({
      contractAddress: token,
      ...balance[token],
    }))
    .filter(({ contractAddress }) => [...tokenList].includes(contractAddress));
}

export const fromHexToString = (hex: string): string =>
  tronweb.BigNumber(hex).toString();

export const fromHexToNumber = (hex: string): number =>
  tronweb.BigNumber(hex).toNumber();

export const toChecksumAddress = (address: string) =>
  tronweb.address.fromHex(address);
