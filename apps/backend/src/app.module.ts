import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnvironment } from './config/environment';
import { DatabaseModule } from './infrastructure/database/database.module';
import { HealthModule } from './modules/health/health.module';
import { OrganizacionModule } from './modules/organizacion/organizacion.module';
import { InventarioModule } from './modules/inventario/inventario.module';
import { SeguridadModule } from './modules/seguridad/seguridad.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      envFilePath: ['.env.local', '../../.env.local'],
      isGlobal: true,
      validate: validateEnvironment,
    }),
    DatabaseModule,
    HealthModule,
    SeguridadModule,
    OrganizacionModule,
    InventarioModule,
  ],
})
export class AppModule {}
