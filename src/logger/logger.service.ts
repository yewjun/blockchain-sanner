import { ConsoleLogger } from '@nestjs/common';
import * as fs from 'fs';

export class LocalLogger extends ConsoleLogger {
  static filename = 'app.log';
  static filepath = '/var/log/app/';
  private _env = process.env.PROJECT_ENV || 'dev';
  private logFilePath = LocalLogger.filepath;

  constructor() {
    super();
    if (this._env === 'dev') {
      this.logFilePath = '';
    }
  }

  /**
   * Write a 'log' level log.
   */
  log(message: any, ...optionalParams: any[]) {
    super.log(message, ...optionalParams);
    const context = `INFO [${optionalParams}]`;
    this.writeLogToFile(super.getTimestamp(), context, message);
  }

  /**
   * Write an 'error' level log.
   */
  error(message: any, ...optionalParams: any[]) {
    super.error(message, ...optionalParams);
    const context = `ERROR [${optionalParams}]`;
    this.writeLogToFile(super.getTimestamp(), context, message);
  }

  /**
   * Write a 'warn' level log.
   */
  warn(message: any, ...optionalParams: any[]) {
    super.warn(message, ...optionalParams);
    const context = `WARN [${optionalParams}]`;
    this.writeLogToFile(super.getTimestamp(), context, message);
  }

  /**
   * Write a 'debug' level log.
   */
  debug(message: any, ...optionalParams: any[]) {
    super.debug(message, ...optionalParams);
    const context = `DEBUG [${optionalParams}]`;
    this.writeLogToFile(super.getTimestamp(), context, message);
  }

  /**
   * Write a 'verbose' level log.
   */
  verbose(message: any, ...optionalParams: any[]) {
    super.verbose(message, ...optionalParams);
    const context = `VERBOSE [${optionalParams}]`;
    this.writeLogToFile(super.getTimestamp(), context, message);
  }

  private writeLogToFile = (
    timestamp: string,
    context: string,
    message: string,
  ): void => {
    const path = `${this.logFilePath}${LocalLogger.filename}`;

    const [date, month, remaining] = timestamp.split('/');
    const [year, time] = remaining.split(', ');
    const reformatTimestamp = `${year}-${month}-${date}T${time}`;
    const logMessage = `${reformatTimestamp} ${context} ${message}\n`;

    fs.appendFile(path, logMessage, 'utf8', (err) => {
      if (err) throw err;
    });
  };
}
