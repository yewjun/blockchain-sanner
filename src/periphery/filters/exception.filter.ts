import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response, Request } from 'express';
import * as fs from 'fs';
import * as jsend from 'jsend';
import {
  ICustomHttpExceptionResponse,
  IErrorLog,
  IErrorResponse,
  IHttpExceptionResponse,
} from './interface/http-exception-response.interface';

@Catch()
export class GlobalExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionsFilter.name);
  catch(exception: Error, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    this.logger.error(
      exception.message,
      exception.stack,
      this.getContext(exception),
    );

    let status: HttpStatus;
    let errorMessage: string;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const errorResponse = exception.getResponse();
      errorMessage =
        (errorResponse as IHttpExceptionResponse).error || exception.message;
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      errorMessage = 'Internal server error occurred';
    }

    const errorResponse = this.getErrorResponse({
      status,
      errorMessage,
      request,
    });
    const errorLog = this.getErrorLog({ errorResponse, request, exception });
    this.writeErrorLogToFile(errorLog);
    response.status(status).json(jsend.fail(errorResponse));
  }

  private getContext = (exception: Error): string => {
    const context = exception.stack?.split(' at ');
    if (context && context.length > 0) {
      const className = context[1].split('.');
      return className.length > 2 ? context[1].split('.')[0]?.trim() : '';
    }
    return '';
  };

  private getErrorResponse = ({
    status,
    errorMessage,
    request,
  }: IErrorResponse): ICustomHttpExceptionResponse => ({
    statusCode: status,
    error: errorMessage,
    path: request.url,
    method: request.method,
    timeStamp: new Date(),
  });

  private getErrorLog = ({
    errorResponse,
    request,
    exception,
  }: IErrorLog): string => {
    const { statusCode, error, timeStamp } = errorResponse;
    const { method, url } = request;

    return `${timeStamp.toISOString()}\n\n
    Response Code: ${statusCode} - Method: ${method} - URL: ${url}\n\n
    ${JSON.stringify(errorResponse)}\n\n
    ${exception instanceof HttpException ? exception.stack : error}\n\n
    `;
  };

  private writeErrorLogToFile = (errorLog: string): void => {
    fs.appendFile('error.log', errorLog, 'utf8', (err) => {
      if (err) throw err;
    });
  };
}
