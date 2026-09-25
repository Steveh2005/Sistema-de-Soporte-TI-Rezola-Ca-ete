import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnvironment } from './config/environment';
import { DatabaseModule } from './infrastructure/database/database.module';
import { HealthModule } from './modules/health/health.module';
import { OrganizacionModule } from './modules/organizacion/organizacion.module';
import { InventarioModule } from './modules/inventario/inventario.module';
import { PrioridadModule } from './modules/prioridad/prioridad.module';
import { SeguridadModule } from './modules/seguridad/seguridad.module';
import { SoporteModule } from './modules/soporte/soporte.module';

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
    SoporteModule,
    PrioridadModule,
  ],
})
export class AppModule {}
