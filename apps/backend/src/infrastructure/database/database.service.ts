import { Injectable, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AsyncLocalStorage } from 'node:async_hooks';
import {
  DataSource,
  type EntityTarget,
  type ObjectLiteral,
  type QueryRunner,
  type Repository,
} from 'typeorm';
import type { Environment } from '../../config/environment';
import { createDatabaseOptions } from '../../config/database.config';

@Injectable()
export class DatabaseService implements OnModuleInit, OnApplicationShutdown {
  private dataSource: DataSource | undefined;
  private readonly transactionContext = new AsyncLocalStorage<QueryRunner>();

  constructor(private readonly config: ConfigService<Environment, true>) {}

  get configured(): boolean {
    return Boolean(this.config.get('SQL_SERVER', { infer: true }));
  }

  get initialized(): boolean {
    return this.dataSource?.isInitialized ?? false;
  }

  async onModuleInit(): Promise<void> {
    const environment = this.environment();
    if (environment.DATABASE_SKIP_INITIALIZATION) return;
    if (!environment.SQL_SERVER && !environment.SQL_DATABASE) return;
    this.dataSource = new DataSource(createDatabaseOptions(environment));
    await this.dataSource.initialize();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.dataSource?.isInitialized) await this.dataSource.destroy();
  }

  async query<T>(sql: string, parameters: unknown[] = []): Promise<T[]> {
    if (!this.dataSource?.isInitialized) throw new Error('SQL Server no está configurado.');
    return this.dataSource.query(sql, parameters) as Promise<T[]>;
  }

  repository<Entity extends ObjectLiteral>(target: EntityTarget<Entity>): Repository<Entity> {
    if (!this.dataSource?.isInitialized) throw new Error('SQL Server no estÃ¡ configurado.');
    return this.dataSource.getRepository(target);
  }

  async transaction<T>(operation: (runner: QueryRunner) => Promise<T>): Promise<T> {
    if (!this.dataSource?.isInitialized) throw new Error('SQL Server no está configurado.');
    const activeRunner = this.transactionContext.getStore();
    if (activeRunner) return operation(activeRunner);
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction('READ COMMITTED');
    try {
      const result = await this.transactionContext.run(runner, () => operation(runner));
      await runner.commitTransaction();
      return result;
    } catch (error) {
      await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }

  private environment(): Environment {
    return {
      NODE_ENV: this.config.get('NODE_ENV', { infer: true }),
      PORT: this.config.get('PORT', { infer: true }),
      APP_NAME: this.config.get('APP_NAME', { infer: true }),
      SQL_PORT: this.config.get('SQL_PORT', { infer: true }),
      SQL_ENCRYPT: this.config.get('SQL_ENCRYPT', { infer: true }),
      SQL_TRUST_SERVER_CERTIFICATE: this.config.get('SQL_TRUST_SERVER_CERTIFICATE', {
        infer: true,
      }),
      DATABASE_SKIP_INITIALIZATION: this.config.get('DATABASE_SKIP_INITIALIZATION', {
        infer: true,
      }),
      TEMP_PASSWORD_EXPIRATION_HOURS: this.config.get('TEMP_PASSWORD_EXPIRATION_HOURS', {
        infer: true,
      }),
      FICHAS_PEDIDO_MAX_FILE_BYTES: this.config.get('FICHAS_PEDIDO_MAX_FILE_BYTES', {
        infer: true,
      }),
      FICHAS_PEDIDO_STORAGE_PATH: this.config.get('FICHAS_PEDIDO_STORAGE_PATH', { infer: true }),
      ...(this.config.get('SQL_SERVER', { infer: true })
        ? { SQL_SERVER: this.config.get('SQL_SERVER', { infer: true }) }
        : {}),
      ...(this.config.get('SQL_DATABASE', { infer: true })
        ? { SQL_DATABASE: this.config.get('SQL_DATABASE', { infer: true }) }
        : {}),
      ...(this.config.get('SQL_USER', { infer: true })
        ? { SQL_USER: this.config.get('SQL_USER', { infer: true }) }
        : {}),
      ...(this.config.get('SQL_PASSWORD', { infer: true })
        ? { SQL_PASSWORD: this.config.get('SQL_PASSWORD', { infer: true }) }
        : {}),
    };
  }
}
