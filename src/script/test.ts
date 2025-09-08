/* eslint-disable @typescript-eslint/no-var-requires */
import { lastValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';
import { sleep } from '../utils';
import {
  IExecuteRpcParams,
  IExecuteRpcResponse,
  IPostResponse,
} from '../rpc/rpc.interface';
import { RpcService } from '../rpc/rpc.service';
import { NestFactory } from '@nestjs/core';
import { INestApplicationContext } from '@nestjs/common';
import { HttpModule, HttpService } from '@nestjs/axios';
import { tronwebInstance } from '../tron/utils/tron.utils';
// import { toHex } from '../ethereum/utils/ethereum.utils';

async function executeRpc(
  app: INestApplicationContext,
  { url, method, params, option }: IExecuteRpcParams,
) {
  const httpService = app.get(HttpService);

  try {
    const id = Date.now();
    const bodyData = {
      jsonrpc: RpcService.jsonrpc,
      method,
      params,
      id,
    };

    const response = await lastValueFrom<IExecuteRpcResponse>(
      httpService
        .post(url, bodyData, option)
        .pipe(map((res: IPostResponse) => res.data)),
    );

    console.log('response: ', url, response);

    if (response.id === id) {
      if ('error' in response) throw new Error(response.error.message);
      return response.result;
    } else {
      throw new Error(`Error RPC response id not match`);
    }
  } catch ({ message }) {
    console.error('RPC error: ', message);
  }
}

function runInterval(app: INestApplicationContext, queue: IExecuteRpcParams[]) {
  let counter = 0;
  setInterval(async () => {
    if (queue.length) {
      try {
        const actions = queue.splice(0, 2);
        // actions.forEach(async (action) => {
        //   const count = ++counter;
        //   console.log('Count: ', count);
        //   const response = await executeRpc(app, action);
        //   console.log('Response: ', count, response);
        // });

        for (const action of actions) {
          if (counter === 1) {
            await sleep(5000);
          }
          const count = ++counter;
          console.log('Count: ', count);
          const response = await executeRpc(app, action);
          console.log('Response: ', count, response);
        }
      } catch ({ message }) {
        console.error('Err: ', message);
      }
    }
  }, 1000);
}

async function main() {
  const app = await NestFactory.createApplicationContext(HttpModule);

  // const api = `https://goerli.infura.io/v3/5510f6b6e7944227b96aadca0f0f48e2`;
  // const listRpcCall: IExecuteRpcParams[] = [
  //   {
  //     url: api,
  //     method: 'eth_getBlockByNumber',
  //     params: [toHex(33814062), true],
  //   },
  //   {
  //     url: api,
  //     method: 'eth_getBlockByNumber',
  //     params: [toHex(33814063), true],
  //   },
  //   {
  //     url: api,
  //     method: 'eth_getBlockByNumber',
  //     params: [toHex(33814064), true],
  //   },
  //   {
  //     url: api,
  //     method: 'eth_getBlockByNumber',
  //     params: [toHex(33814065), true],
  //   },
  //   {
  //     url: api,
  //     method: 'eth_getBlockByNumber',
  //     params: [toHex(33814066), true],
  //   },
  //   {
  //     url: api,
  //     method: 'eth_getBlockByNumber',
  //     params: [toHex(33814067), true],
  //   },
  // ];

  const tronWeb = tronwebInstance('eb201dbf-7f59-4fc7-b19a-3b67f52c9dad');
  console.log(
    'txn info: ',
    tronWeb.trx.getTransactionInfo(
      'c253a46dcbb679e1138018a8ba57a6911e8b30fa1167686d2d7ad766e1aa8ee9',
    ),
  );

  // const api = `https://nile.trongrid.io/jsonrpc`;
  // const listRpcCall: IExecuteRpcParams[] = [
  //   {
  //     url: api,
  //     method: 'eth_getTransactionByHash',
  //     params: [
  //       'c253a46dcbb679e1138018a8ba57a6911e8b30fa1167686d2d7ad766e1aa8ee9',
  //     ],
  //   },
  // ];
  // runInterval(app, listRpcCall);
}

main();
