const environments = ['dev', 'stage', 'production'] as const;
type Environment = (typeof environments)[number];

export function loadRuntimeConfig(env: NodeJS.ProcessEnv = process.env) {
  const name = env.APP_ENV ?? 'dev';
  if (!environments.some(value => value === name)) {
    throw new Error('APP_ENV must be dev, stage or production');
  }
  const port = Number(env.PORT ?? '3000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  const originList = env.CORS_ORIGINS ?? (name === 'dev' ? 'http://localhost:4200,http://localhost:4300' : '');
  const origins = originList.split(',').map(value => value.trim()).filter(Boolean);
  for (const origin of origins) {
    const url = new URL(origin);
    if (url.origin !== origin || !['https:', 'http:'].includes(url.protocol)) {
      throw new Error('CORS_ORIGINS must contain HTTP origins without paths');
    }
    if (name !== 'dev' && url.protocol !== 'https:') {
      throw new Error('Non-development origins must use HTTPS');
    }
  }
  return { name: name as Environment, port, origins };
}
