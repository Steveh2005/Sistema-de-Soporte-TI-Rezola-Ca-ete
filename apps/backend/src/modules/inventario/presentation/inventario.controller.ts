import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import {
  RequirePermission,
  RequirePermissions,
} from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import { InventarioService } from '../application/inventario.service';
import { IdentificadorBienService } from '../application/identificador-bien.service';
import { AsignacionMovimientoService } from '../application/asignacion-movimiento.service';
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
  AbrirIdentificadorDto,
  CerrarIdentificadorDto,
  IdentificadorBienCommandResponseDto,
  IdentificadorBienResponseDto,
  ReemplazarIdentificadorDto,
  TipoIdentificadorBienResponseDto,
  AsignacionBienDto,
  AsignacionBienCommandResponseDto,
  AsignacionesBienResponseDto,
  CerrarAsignacionBienDto,
  MovimientoBienCommandResponseDto,
  MovimientoCambiarAmbienteDto,
  MovimientoAsignacionCommandResponseDto,
  MovimientoRegularizarDto,
  MovimientosBienResponseDto,
  ReasignarAsignacionBienDto,
  EntregarBienDto,
  ReasignarMovimientoBienDto,
} from './inventario.dtos';
import { InventarioExceptionFilter } from './inventario-exception.filter';

@ApiCookieAuth()
@UseFilters(InventarioExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiTags('inventario')
@Controller()
export class InventarioController {
  constructor(
    private readonly service: InventarioService,
    private readonly identificadores: IdentificadorBienService,
    private readonly asignacionesMovimientos: AsignacionMovimientoService,
  ) {}
  @Get('bienes-tecnologicos/:bienId/asignaciones')
  @RequirePermission('inventario.asignaciones.consultar')
  @ApiOkResponse({ type: AsignacionesBienResponseDto })
  asignaciones(@Param('bienId', ParseIntPipe) bienId: number) {
    return this.asignacionesMovimientos.asignaciones(bienId);
  }

  @Post('bienes-tecnologicos/:bienId/asignaciones')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.asignaciones.crear')
  @ApiCreatedResponse({ type: AsignacionBienCommandResponseDto })
  crearAsignacion(@Param('bienId', ParseIntPipe) bienId: number, @Body() body: AsignacionBienDto) {
    return this.asignacionesMovimientos.abrir(bienId, { ...body, fecha: body.vigenteDesde });
  }

  @Post('bienes-tecnologicos/:bienId/asignaciones/:asignacionId/cerrar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.asignaciones.actualizar')
  @ApiOkResponse({ type: AsignacionBienCommandResponseDto })
  cerrarAsignacion(
    @Param('bienId', ParseIntPipe) bienId: number,
    @Param('asignacionId', ParseIntPipe) id: number,
    @Body() body: CerrarAsignacionBienDto,
  ) {
    return this.asignacionesMovimientos.cerrar(bienId, id, body);
  }

  @Post('bienes-tecnologicos/:bienId/asignaciones/:asignacionId/reasignar')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.asignaciones.actualizar')
  @ApiCreatedResponse({ type: AsignacionBienCommandResponseDto })
  reasignarAsignacion(
    @Param('bienId', ParseIntPipe) bienId: number,
    @Param('asignacionId', ParseIntPipe) id: number,
    @Body() body: ReasignarAsignacionBienDto,
  ) {
    return this.asignacionesMovimientos.reasignar(bienId, id, {
      ...body,
      fecha: body.fechaEfectiva,
    });
  }

  @Get('bienes-tecnologicos/:bienId/movimientos')
  @RequirePermission('inventario.movimientos.consultar')
  @ApiOkResponse({ type: MovimientosBienResponseDto })
  movimientos(@Param('bienId', ParseIntPipe) bienId: number) {
    return this.asignacionesMovimientos.movimientos(bienId);
  }

  @Post('bienes-tecnologicos/:bienId/movimientos/regularizar')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.movimientos.registrar')
  @ApiCreatedResponse({ type: MovimientoBienCommandResponseDto })
  regularizar(
    @Param('bienId', ParseIntPipe) bienId: number,
    @Body() body: MovimientoRegularizarDto,
  ) {
    return this.asignacionesMovimientos.regularizar(bienId, body);
  }

  @Post('bienes-tecnologicos/:bienId/movimientos/cambiar-ambiente')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.movimientos.registrar')
  @ApiCreatedResponse({ type: MovimientoBienCommandResponseDto })
  cambiarAmbiente(
    @Param('bienId', ParseIntPipe) bienId: number,
    @Body() body: MovimientoCambiarAmbienteDto,
  ) {
    return this.asignacionesMovimientos.cambiarAmbiente(bienId, body);
  }

  @Post('bienes-tecnologicos/:bienId/movimientos/entregar')
  @UseGuards(CsrfGuard)
  @RequirePermissions('inventario.asignaciones.crear', 'inventario.movimientos.registrar')
  @ApiCreatedResponse({ type: MovimientoAsignacionCommandResponseDto })
  entregar(@Param('bienId', ParseIntPipe) bienId: number, @Body() body: EntregarBienDto) {
    return this.asignacionesMovimientos.entregar(bienId, body);
  }

  @Post('bienes-tecnologicos/:bienId/movimientos/reasignar')
  @UseGuards(CsrfGuard)
  @RequirePermissions('inventario.asignaciones.actualizar', 'inventario.movimientos.registrar')
  @ApiCreatedResponse({ type: MovimientoAsignacionCommandResponseDto })
  reasignarMovimiento(
    @Param('bienId', ParseIntPipe) bienId: number,
    @Body() body: ReasignarMovimientoBienDto,
  ) {
    return this.asignacionesMovimientos.reasignarConMovimiento(bienId, body);
  }
  @Get('tipos-identificador-bien')
  @RequirePermission('inventario.identificadores.consultar')
  @ApiOkResponse({ type: TipoIdentificadorBienResponseDto, isArray: true })
  tiposIdentificador() {
    return this.identificadores.tipos();
  }
  @Get('bienes-tecnologicos/:bienId/identificadores')
  @RequirePermission('inventario.identificadores.consultar')
  @ApiOkResponse({ type: IdentificadorBienResponseDto, isArray: true })
  historial(@Param('bienId', ParseIntPipe) bienId: number) {
    return this.identificadores.historial(bienId);
  }
  @Post('bienes-tecnologicos/:bienId/identificadores')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.identificadores.crear')
  @ApiCreatedResponse({ type: IdentificadorBienCommandResponseDto })
  abrir(@Param('bienId', ParseIntPipe) bienId: number, @Body() body: AbrirIdentificadorDto) {
    return this.identificadores.abrir(bienId, body);
  }
  @Post('bienes-tecnologicos/:bienId/identificadores/:identificadorId/cerrar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.identificadores.actualizar')
  @ApiOkResponse({ type: IdentificadorBienCommandResponseDto })
  cerrar(
    @Param('bienId', ParseIntPipe) bienId: number,
    @Param('identificadorId', ParseIntPipe) id: number,
    @Body() body: CerrarIdentificadorDto,
  ) {
    return this.identificadores.cerrar(bienId, id, body);
  }
  @Post('bienes-tecnologicos/:bienId/identificadores/:identificadorId/reemplazar')
  @UseGuards(CsrfGuard)
  @RequirePermission('inventario.identificadores.actualizar')
  @ApiCreatedResponse({ type: IdentificadorBienCommandResponseDto })
  reemplazar(
    @Param('bienId', ParseIntPipe) bienId: number,
    @Param('identificadorId', ParseIntPipe) id: number,
    @Body() body: ReemplazarIdentificadorDto,
  ) {
    return this.identificadores.reemplazar(bienId, id, body);
  }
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
