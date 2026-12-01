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
import { StockModule } from './modules/stock/stock.module';
import { FichasPedidoModule } from './modules/fichas-pedido/fichas-pedido.module';
import { RedModule } from './modules/red/red.module';
import { AtencionTecnicaModule } from './modules/atencion-tecnica/atencion-tecnica.module';
import { ReportesModule } from './modules/reportes/reportes.module';
import { ActasEntregaModule } from './modules/actas-entrega/actas-entrega.module';
import { SoftwareModule } from './modules/software/software.module';
import { HorariosModule } from './modules/horarios/horarios.module';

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
    StockModule,
    FichasPedidoModule,
    RedModule,
    AtencionTecnicaModule,
    ReportesModule,
    ActasEntregaModule,
    SoftwareModule,
    HorariosModule,
  ],
})
export class AppModule {}
