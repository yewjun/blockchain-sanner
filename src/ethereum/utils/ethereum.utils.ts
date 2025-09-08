import { utils, BigNumber } from 'ethers';
import { Interface } from 'ethers/lib/utils';

import {
  IDecodedTransferLog,
  IEventLog,
} from '../interface/ethereum.interface';

export const fromHexToString = (hex: string): string =>
  BigNumber.from(hex).toString();

export const fromHexToNumber = (hex: string): number =>
  BigNumber.from(hex).toNumber();

export const convertEthHexBalance = (hex: string): string =>
  utils.formatEther(fromHexToString(hex));

export const toHex = (value: number): string => utils.hexValue(value);

export const toChecksumAddress = (address: string) => {
  try {
    if (!address) {
      throw new Error();
    }
    return utils.getAddress(address);
  } catch (_) {
    return null;
  }
};

export const convertWeiToEther = (value: number) => value / 10 ** 18;

export const decodeTransferEventLog = (
  abi: Array<string>,
  result: IEventLog,
): IDecodedTransferLog => {
  const iface = new Interface(abi);
  const [fromAddress, toAddress, amount] = iface.decodeEventLog(
    'Transfer',
    result.data,
    result.topics,
  );
  return {
    fromAddress: toChecksumAddress(fromAddress),
    toAddress: toChecksumAddress(toAddress),
    amount: amount.toString(),
  };
};
