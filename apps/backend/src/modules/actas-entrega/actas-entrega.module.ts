import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { ActasEntregaService } from './application/actas-entrega.service';
import { ActasEntregaController } from './presentation/actas-entrega.controller';
import { PdfActaEntregaGenerator } from './infrastructure/pdf-acta-entrega.generator';
@Module({
  imports: [SeguridadModule],
  providers: [ActasEntregaService, PdfActaEntregaGenerator],
  controllers: [ActasEntregaController],
})
export class ActasEntregaModule {}
