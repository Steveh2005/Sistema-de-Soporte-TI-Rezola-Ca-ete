import type { DataSourceOptions } from 'typeorm';
import type { Environment } from './environment';
import {
  AliasUnidadOrganizacionalOrmEntity,
  AsignacionFuncionInstitucionalOrmEntity,
  AsignacionOrganizacionalPersonaOrmEntity,
  FuncionInstitucionalOrmEntity,
  UbicacionFisicaOrmEntity,
  UnidadOrganizacionalOrmEntity,
} from '../modules/organizacion/infrastructure/orm/organizacion.orm-entities';

export function createDatabaseOptions(environment: Environment): DataSourceOptions {
  if (!environment.SQL_SERVER || !environment.SQL_DATABASE) {
    throw new Error('La configuración de SQL Server no está completa.');
  }

  return {
    type: 'mssql',
    host: environment.SQL_SERVER,
    port: environment.SQL_PORT,
    database: environment.SQL_DATABASE,
    ...(environment.SQL_USER && environment.SQL_PASSWORD
      ? { username: environment.SQL_USER, password: environment.SQL_PASSWORD }
      : {}),
    synchronize: false,
    migrationsRun: false,
    entities: [
      UnidadOrganizacionalOrmEntity,
      AliasUnidadOrganizacionalOrmEntity,
      UbicacionFisicaOrmEntity,
      AsignacionOrganizacionalPersonaOrmEntity,
      FuncionInstitucionalOrmEntity,
      AsignacionFuncionInstitucionalOrmEntity,
    ],
    options: {
      encrypt: environment.SQL_ENCRYPT,
      trustServerCertificate: environment.SQL_TRUST_SERVER_CERTIFICATE,
      useUTC: true,
    },
  };
}
