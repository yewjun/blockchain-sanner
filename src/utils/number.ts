import Decimal from 'decimal.js';

export const moveDP = (input: string, decimal: number): string => {
  return new Decimal(input).dividedBy(10 ** decimal).toString();
};

export const toPower = (input: string | number): number => {
  return new Decimal(10).toPower(input).toNumber();
};
