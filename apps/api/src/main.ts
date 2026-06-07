import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3001' });
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`HMS API on http://localhost:${port}  (AUTH_MODE=${process.env.AUTH_MODE ?? 'prod'})`);
}
bootstrap();
