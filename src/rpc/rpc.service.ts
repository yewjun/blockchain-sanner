import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { lastValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  IExecuteRpcParams,
  IExecuteRpcResponse,
  IPostResponse,
} from './rpc.interface';

@Injectable()
export class RpcService {
  static jsonrpc = '2.0';

  private logger = new Logger('RpcService');

  constructor(private readonly httpService: HttpService) {}

  public async executeRpc({ url, method, params, option }: IExecuteRpcParams) {
    try {
      const id = Date.now();
      const bodyData = {
        jsonrpc: RpcService.jsonrpc,
        method,
        params,
        id,
      };

      const response = await lastValueFrom<IExecuteRpcResponse>(
        this.httpService
          .post(url, bodyData, option)
          .pipe(map((res: IPostResponse) => res.data)),
      );

      if (response.id === id) {
        if ('error' in response) throw new Error(response.error.message);
        return response.result;
      } else {
        throw new Error(`Error RPC response id not match`);
      }
    } catch ({ message }) {
      this.logger.error(message);
    }
  }
}
