
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

const isTestEnvironment = process.env.NODE_ENV === 'test';

export const databaseConfig: TypeOrmModuleOptions = {
  type: 'better-sqlite3',
  database: isTestEnvironment
    ? ':memory:'
    : process.env.DATABASE_PATH || 'pawcarehub.sqlite',
  autoLoadEntities: true,
  synchronize: process.env.NODE_ENV !== 'production',
};
