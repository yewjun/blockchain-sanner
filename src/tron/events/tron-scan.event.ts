import { ITransaction } from 'src/crypto/interface/crypto.interface';
import { IContractTokenBalance } from '../interface/tron.interface';

export const TRON_SCAN_EVENT = 'tron.scan';

export class TronScanEvent {
  [address: string]: {
    transaction: ITransaction[];
    balance: IContractTokenBalance[];
  };
}
