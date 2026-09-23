import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import { InventarioService } from '../application/inventario.service';
import {
  ActualizarBienDto,
  BienesPageResponseDto,
  BienTecnologicoResponseDto,
  ConfiguracionCaracteristicaResponseDto,
  CrearBienDto,
  MarcaResponseDto,
  ModeloTecnologicoResponseDto,
  ModelosQueryDto,
  PaginationQueryDto,
  TipoElementoTecnologicoResponseDto,
} from './inventario.dtos';
import { InventarioExceptionFilter } from './inventario-exception.filter';

@ApiCookieAuth()
@UseFilters(InventarioExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiTags('inventario')
@Controller()
export class InventarioController {
  constructor(private readonly service: InventarioService) {}
  @Get('bienes-tecnologicos')
  @RequirePermission('inventario.bienes.consultar')
  @ApiOkResponse({ type: BienesPageResponseDto })
  list(@Query() query: PaginationQueryDto) {
    return this.service.listarBienes(query.page, query.pageSize, query.search);
  }
  @Get('bienes-tecnologicos/:bienId')
  @RequirePermission('inventario.bienes.consultar')
  @ApiOkResponse({ type: BienTecnologicoResponseDto })
  detail(@Param('bienId', ParseIntPipe) id: number) {
    return this.service.obtenerBien(id);
  }
  @Post('bienes-tecnologicos')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.bienes.crear')
  @ApiCreatedResponse({ type: BienTecnologicoResponseDto })
  create(@Body() body: CrearBienDto) {
    return this.service.crear(body);
  }
  @Patch('bienes-tecnologicos/:bienId')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.bienes.actualizar')
  @ApiOkResponse({ type: BienTecnologicoResponseDto })
  update(@Param('bienId', ParseIntPipe) id: number, @Body() body: ActualizarBienDto) {
    return this.service.actualizar(id, body);
  }
  @Get('tipos-elementos-tecnologicos')
  @RequirePermission('inventario.bienes.consultar')
  @ApiOkResponse({ type: TipoElementoTecnologicoResponseDto, isArray: true })
  tipos() {
    return this.service.tipos();
  }
  @Get('marcas')
  @RequirePermission('inventario.bienes.consultar')
  @ApiOkResponse({ type: MarcaResponseDto, isArray: true })
  marcas() {
    return this.service.marcas();
  }
  @Get('modelos-tecnologicos')
  @RequirePermission('inventario.bienes.consultar')
  @ApiOkResponse({ type: ModeloTecnologicoResponseDto, isArray: true })
  modelos(@Query() query: ModelosQueryDto) {
    return this.service.modelos(query.tipoId, query.marcaId);
  }
  @Get('tipos-elementos-tecnologicos/:tipoId/caracteristicas')
  @RequirePermission('inventario.bienes.consultar')
  @ApiOkResponse({ type: ConfiguracionCaracteristicaResponseDto, isArray: true })
  configuracion(@Param('tipoId', ParseIntPipe) id: number) {
    return this.service.configuracion(id);
  }
}
