import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { getHealth } from '../application/get-health.js';
import { MongoService } from '../../../platform/database/mongo.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly mongo: MongoService) {}

  @Get()
  check() {
    return getHealth();
  }

  @Get('ready')
  async ready() {
    if (!this.mongo.isConfigured()) {
      throw new HttpException(
        { status: 'unavailable', service: 'academic-portal-api', database: 'not_configured' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    try {
      const info = await this.mongo.ping();
      return {
        status: 'ok',
        service: 'academic-portal-api',
        database: 'connected',
        mongoVersion: info.version ?? null,
        replicaSet: info.replicaSet ?? null,
      };
    } catch {
      throw new HttpException(
        { status: 'unavailable', service: 'academic-portal-api', database: 'disconnected' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
