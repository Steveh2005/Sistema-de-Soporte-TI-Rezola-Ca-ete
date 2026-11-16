import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { AtencionTecnicaService } from './application/atencion-tecnica.service';
import { AtencionTecnicaController } from './presentation/atencion-tecnica.controller';
@Module({
  imports: [SeguridadModule],
  controllers: [AtencionTecnicaController],
  providers: [AtencionTecnicaService],
})
export class AtencionTecnicaModule {}
