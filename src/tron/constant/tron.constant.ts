import { TRONGRID_API_KEY } from '../config/tron.config';

export const TRX_COIN = {
  name: 'trx',
  decimals: 6,
  symbol: 'TRX',
};

export const TRON_TESTNET = {
  SHASTA: {
    FULL_NODE: 'https://api.shasta.trongrid.io',
    SOLIDITY_NODE: 'https://api.shasta.trongrid.io',
    EVENT_SERVER: 'https://api.shasta.trongrid.io',
    API_KEY: TRONGRID_API_KEY,
  },
  NILE: {
    FULL_NODE: 'https://api.nileex.io',
    SOLIDITY_NODE: 'https://api.nileex.io',
    EVENT_SERVER: 'https://event.nileex.io',
    API_KEY: TRONGRID_API_KEY,
  },
};

export const TRON_CONTRACT_ADDRESS = {
  NILE_USDT: 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj',
};

export const TRON_DEFAULT_USER_ADDRESS = [
  'TCDnhbSrAb2q6G4kAVVMLzAxNedpt7oowf',
  'TVyQnMYKPv3nkhYgVvd4E6kZwAZr2coG71',
];
