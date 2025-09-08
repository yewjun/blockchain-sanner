import { Controller, Get } from '@nestjs/common';
import {
  HealthCheckService,
  HttpHealthIndicator,
  HealthCheck,
} from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private http: HttpHealthIndicator,
  ) {}

  @Get('/readiness')
  @HealthCheck()
  readinessCheck() {
    return true;
  }

  @Get('/liveness')
  @HealthCheck()
  livenessCheck() {
    return true;
  }
}
