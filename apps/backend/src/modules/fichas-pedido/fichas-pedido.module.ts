import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { FichasPedidoService } from './application/fichas-pedido.service';
import { ArchivoFichaPedidoStorage } from './infrastructure/archivo-ficha-pedido.storage';
import { FichasPedidoRepository } from './infrastructure/fichas-pedido.repository';
import { FichasPedidoController } from './presentation/fichas-pedido.controller';
import { AtencionFichaPedidoController } from './presentation/atencion-ficha-pedido.controller';
import { AtencionFichaPedidoService } from './application/atencion-ficha-pedido.service';
import { FichasSoporteService } from './application/fichas-soporte.service';
import { FichasSoporteController } from './presentation/fichas-soporte.controller';
import { PdfFichaSoporteGenerator } from './infrastructure/pdf-ficha-soporte.generator';
import { PdfFichaSoporteStorage } from './infrastructure/pdf-ficha-soporte.storage';
import { FichasBajaService } from './application/fichas-baja.service';
import { FichasBajaController } from './presentation/fichas-baja.controller';
import { PdfFichaBajaGenerator } from './infrastructure/pdf-ficha-baja.generator';
import { GeminiDocumentReaderService } from './infrastructure/gemini-document-reader.service';
import { GeminiDocumentReaderController } from './presentation/gemini-document-reader.controller';
@Module({
  imports: [SeguridadModule],
  controllers: [
    FichasPedidoController,
    AtencionFichaPedidoController,
    FichasSoporteController,
    FichasBajaController,
    GeminiDocumentReaderController,
  ],
  providers: [
    FichasPedidoService,
    AtencionFichaPedidoService,
    FichasSoporteService,
    FichasBajaService,
    FichasPedidoRepository,
    ArchivoFichaPedidoStorage,
    PdfFichaSoporteGenerator,
    PdfFichaSoporteStorage,
    PdfFichaBajaGenerator,
    GeminiDocumentReaderService,
  ],
})
export class FichasPedidoModule {}
