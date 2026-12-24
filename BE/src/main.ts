import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { loadRuntimeConfig } from './platform/config/runtime-config.js';

const config = loadRuntimeConfig();
const app = await NestFactory.create(AppModule);
app.setGlobalPrefix('api/v1');
if (config.origins.length) {
  app.enableCors({ origin: config.origins });
}
app.enableShutdownHooks();
await app.listen(config.port, '0.0.0.0');
