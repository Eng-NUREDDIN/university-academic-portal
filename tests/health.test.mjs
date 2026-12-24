import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../BE/dist/app.module.js';
import { loadRuntimeConfig } from '../BE/dist/platform/config/runtime-config.js';

test('versioned health route answers over HTTP', async () => {
  const app = await NestFactory.create(AppModule, { logger: false });
  try {
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const response = await fetch((await app.getUrl()) + '/api/v1/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', service: 'academic-portal-api' });
  } finally {
    await app.close();
  }
});

test('rejects invalid environment and insecure stage origins', () => {
  assert.throws(() => loadRuntimeConfig({ APP_ENV: 'qa' }));
  assert.throws(() => loadRuntimeConfig({ APP_ENV: 'stage', CORS_ORIGINS: 'http://example.test' }));
  assert.equal(loadRuntimeConfig({ APP_ENV: 'dev' }).port, 3000);
});
