import { HttpStatus } from '@nestjs/common';
import { Request } from 'express';

export interface IHttpExceptionResponse {
  statusCode: number;
  error: string;
}

export interface ICustomHttpExceptionResponse extends IHttpExceptionResponse {
  path: string;
  method: string;
  timeStamp: Date;
}

export interface IErrorResponse {
  status: HttpStatus;
  errorMessage: string;
  request: Request;
}

export interface IErrorLog {
  errorResponse: ICustomHttpExceptionResponse;
  request: Request;
  exception: unknown;
}
