import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { loadRuntimeConfig } from './platform/config/runtime-config.js';

const config = loadRuntimeConfig();
const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.getHttpAdapter().getInstance().disable?.('x-powered-by');
app.useBodyParser('json', { limit: '15mb' });
app.use((_req: unknown, res: { setHeader(name: string, value: string): void }, next: () => void) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.setGlobalPrefix('api/v1');
if (config.origins.length) {
  app.enableCors({
    origin: config.origins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  });
}
app.enableShutdownHooks();
await app.listen(config.port, '0.0.0.0');
