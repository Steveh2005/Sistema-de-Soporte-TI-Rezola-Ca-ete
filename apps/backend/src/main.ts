import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { createApplication } from './bootstrap';
import type { Environment } from './config/environment';

async function bootstrap(): Promise<void> {
  const app = await createApplication();
  const config = app.get(ConfigService<Environment, true>);
  await app.listen(config.get('PORT', { infer: true }), '127.0.0.1');
}

void bootstrap();
