
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import session = require('express-session');
import Database = require('better-sqlite3');
const SQLiteStoreFactory = require('better-sqlite3-session-store');
import { AppModule } from './app.module';

const SQLiteStore = SQLiteStoreFactory(session);

async function bootstrap(): Promise<void> {
  if (!process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET is missing from the environment');
  }

  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  });

  const sessionDatabase = new Database('pawcarehub.sqlite');

 app.enableCors({
  origin: [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.use(
    session({
      name: 'pawcarehub.sid',
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      store: new SQLiteStore({
        client: sessionDatabase,
        expired: {
          clear: true,
          intervalMs: 15 * 60 * 1000,
        },
      }),
      cookie: {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24,
      },
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(3001, '127.0.0.1');

  console.log('PawCare Hub API running at http://127.0.0.1:3001');
}

bootstrap().catch((error: unknown) => {
  console.error('Failed to start PawCare Hub API:', error);
  process.exitCode = 1;
});
