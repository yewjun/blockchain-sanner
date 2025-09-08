import { NestApplication } from '@nestjs/core';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { GlobalExceptionsFilter } from './periphery/filters/exception.filter';
import { GlobalValidationPipe } from './periphery/pipes/validation.pipe';
import { MAX_PAYLOAD_LIMIT } from './shared/constants/parameter.constant';

export const configureApp = (app: NestApplication) => {
  // secure by setting various HTTP headers
  app.use(
    helmet({
      referrerPolicy: {
        policy: 'origin',
      },
    }),
  );
  app.use(json({ limit: MAX_PAYLOAD_LIMIT }));
  app.use(urlencoded({ limit: MAX_PAYLOAD_LIMIT, extended: true }));
  app.useGlobalFilters(new GlobalExceptionsFilter());
  app.useGlobalPipes(new GlobalValidationPipe());
  app.enableCors();
};
