import { Controller, Get } from '@nestjs/common';
import { getHealth } from '../application/get-health.js';

@Controller('health')
export class HealthController {
  @Get()
  read() {
    return getHealth();
  }
}
