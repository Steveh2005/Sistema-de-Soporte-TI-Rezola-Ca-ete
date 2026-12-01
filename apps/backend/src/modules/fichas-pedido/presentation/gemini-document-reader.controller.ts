import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import { GeminiDocumentReaderService } from '../infrastructure/gemini-document-reader.service';
import { LeerDocumentoIaDto } from './fichas-pedido.dtos';

@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('fichas-pedido')
export class GeminiDocumentReaderController {
  constructor(private readonly reader: GeminiDocumentReaderService) {}
  @Post('leer-documento-ia')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.pedido.crear')
  leer(@Body() body: LeerDocumentoIaDto) {
    return this.reader.extraer(body.imagenDataUrl);
  }
}
