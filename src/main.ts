import { Logger, NestApplicationOptions } from '@nestjs/common';
import { NestApplication, NestFactory } from '@nestjs/core';
import { createLightship } from 'lightship';

import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { LocalLogger } from './logger/logger.service';

async function bootstrap() {
  const logger = new Logger('bootstrap');
  const options: NestApplicationOptions = {
    cors: {
      origin: ['http://localhost:3000'],
      credentials: true,
    },
    bodyParser: true,
    logger: new LocalLogger(),
  };

  const app: NestApplication = await NestFactory.create(AppModule, options);

  const lightship = createLightship();
  (await lightship).registerShutdownHandler(() => {
    setTimeout(() => app.close().catch((err) => logger.error(err)), 5000);
  });

  configureApp(app);

  await app.listen(3000);
}

bootstrap();
