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
import { ClasificacionIncidenciaService } from '../application/clasificacion-incidencia.service';
import { IncidenciaService } from '../application/incidencia.service';
import { SolicitudService } from '../application/solicitud.service';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import {
  RequirePermission,
  RequirePermissions,
} from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import {
  AjustarPrioridadDto,
  AjustePrioridadResponseDto,
  ActualizarClasificacionDto,
  ActualizarImpactoSeveridadDto,
  ActualizarUnidadSolicitudDto,
  CambioEstadoDto,
  CambioEstadoResponseDto,
  ClasificacionCommandResponseDto,
  ClasificacionResponseDto,
  CommandResponseDto,
  CrearClasificacionDto,
  CrearIncidenciaDto,
  CrearSolicitudDto,
  IdentificarBienDto,
  IncidenciasQueryDto,
  IncidenciaDetalleResponseDto,
  IncidenciasPageResponseDto,
  SolicitudCommandResponseDto,
  SolicitudDetalleResponseDto,
  SolicitudesPageResponseDto,
  SolicitudesQueryDto,
} from './soporte.dtos';
import { SoporteExceptionFilter } from './soporte-exception.filter';

@ApiCookieAuth()
@UseFilters(SoporteExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiTags('soporte-solicitudes')
@Controller('solicitudes-soporte')
export class SolicitudesSoporteController {
  constructor(
    private readonly solicitudes: SolicitudService,
    private readonly incidencias: IncidenciaService,
  ) {}

  @Get()
  @RequirePermission('soporte.solicitudes.consultar')
  @ApiOkResponse({ type: SolicitudesPageResponseDto })
  listar(@Query() query: SolicitudesQueryDto) {
    return this.solicitudes.listar({
      page: query.page,
      pageSize: query.pageSize,
      ...(query.unidadSolicitanteId === undefined
        ? {}
        : { unidadSolicitanteId: query.unidadSolicitanteId }),
      ...(query.fechaRecepcionDesde
        ? { fechaRecepcionDesde: new Date(query.fechaRecepcionDesde) }
        : {}),
      ...(query.fechaRecepcionHasta
        ? { fechaRecepcionHasta: new Date(query.fechaRecepcionHasta) }
        : {}),
    });
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermissions('soporte.solicitudes.crear', 'soporte.incidencias.crear')
  @ApiCreatedResponse({ type: SolicitudCommandResponseDto })
  crear(@Body() body: CrearSolicitudDto) {
    return this.solicitudes.registrarSolicitud(body);
  }

  @Get(':solicitudId')
  @RequirePermission('soporte.solicitudes.consultar')
  @ApiOkResponse({ type: SolicitudDetalleResponseDto })
  detalle(@Param('solicitudId', ParseIntPipe) solicitudId: number) {
    return this.solicitudes.obtenerDetalle(solicitudId);
  }

  @Patch(':solicitudId/unidad')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.solicitudes.actualizar')
  @ApiOkResponse({ type: SolicitudCommandResponseDto })
  actualizarUnidad(
    @Param('solicitudId', ParseIntPipe) solicitudId: number,
    @Body() body: ActualizarUnidadSolicitudDto,
  ) {
    return this.solicitudes.actualizarUnidad(solicitudId, body);
  }

  @Post(':solicitudId/incidencias')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.crear')
  @ApiCreatedResponse({ type: CommandResponseDto })
  crearIncidencia(
    @Param('solicitudId', ParseIntPipe) solicitudId: number,
    @Body() body: CrearIncidenciaDto,
  ) {
    return this.incidencias.crearIncidencia({ ...body, solicitudSoporteId: solicitudId });
  }
}

@ApiCookieAuth()
@UseFilters(SoporteExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiTags('soporte-incidencias')
@Controller('incidencias')
export class IncidenciasController {
  constructor(private readonly incidencias: IncidenciaService) {}

  @Get()
  @RequirePermission('soporte.incidencias.consultar')
  @ApiOkResponse({ type: IncidenciasPageResponseDto })
  listar(@Query() query: IncidenciasQueryDto) {
    return this.incidencias.listar(query);
  }

  @Get(':incidenciaId')
  @RequirePermission('soporte.incidencias.consultar')
  @ApiOkResponse({ type: IncidenciaDetalleResponseDto })
  detalle(@Param('incidenciaId', ParseIntPipe) incidenciaId: number) {
    return this.incidencias.obtenerPorId(incidenciaId);
  }

  @Patch(':incidenciaId/impacto-severidad')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.actualizar')
  @ApiOkResponse({ type: CommandResponseDto })
  actualizarImpactoSeveridad(
    @Param('incidenciaId', ParseIntPipe) incidenciaId: number,
    @Body() body: ActualizarImpactoSeveridadDto,
  ) {
    return this.incidencias.actualizarImpactoSeveridad(incidenciaId, body);
  }

  @Patch(':incidenciaId/bien')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.actualizar')
  @ApiOkResponse({ type: CommandResponseDto })
  identificarBien(
    @Param('incidenciaId', ParseIntPipe) incidenciaId: number,
    @Body() body: IdentificarBienDto,
  ) {
    return this.incidencias.identificarBien(incidenciaId, body);
  }

  @Post(':incidenciaId/cambios-estado')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.estado.cambiar')
  @ApiOkResponse({ type: CambioEstadoResponseDto })
  async cambiarEstado(
    @Param('incidenciaId', ParseIntPipe) incidenciaId: number,
    @Body() body: CambioEstadoDto,
  ) {
    const resultado = await this.incidencias.cambiarEstado(
      incidenciaId,
      body.nuevoEstado,
      body.motivo,
      body.observaciones,
      body.secuenciaEstadoEsperada,
    );
    return { ...resultado, estado: body.nuevoEstado };
  }

  @Post(':incidenciaId/ajustes-prioridad')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.prioridad.ajustar')
  @ApiOkResponse({ type: AjustePrioridadResponseDto })
  async ajustarPrioridad(
    @Param('incidenciaId', ParseIntPipe) incidenciaId: number,
    @Body() body: AjustarPrioridadDto,
  ) {
    const resultado = await this.incidencias.ajustarPrioridadManual(incidenciaId, body);
    return { ...resultado, prioridad: body.prioridad, tipo: 'AJUSTE_MANUAL' as const };
  }
}

@ApiCookieAuth()
@UseFilters(SoporteExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiTags('soporte-clasificaciones')
@Controller('clasificaciones-incidencia')
export class ClasificacionesIncidenciaController {
  constructor(private readonly clasificaciones: ClasificacionIncidenciaService) {}

  @Get()
  @RequirePermission('soporte.incidencias.consultar')
  @ApiOkResponse({ type: ClasificacionResponseDto, isArray: true })
  listar() {
    return this.clasificaciones.listar();
  }

  @Get(':clasificacionIncidenciaId')
  @RequirePermission('soporte.incidencias.consultar')
  @ApiOkResponse({ type: ClasificacionResponseDto })
  detalle(@Param('clasificacionIncidenciaId', ParseIntPipe) id: number) {
    return this.clasificaciones.obtenerPorId(id);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.clasificaciones.administrar')
  @ApiCreatedResponse({ type: ClasificacionCommandResponseDto })
  crear(@Body() body: CrearClasificacionDto) {
    return this.clasificaciones.crear(body);
  }

  @Patch(':clasificacionIncidenciaId')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.clasificaciones.administrar')
  @ApiOkResponse({ type: ClasificacionCommandResponseDto })
  actualizar(
    @Param('clasificacionIncidenciaId', ParseIntPipe) id: number,
    @Body() body: ActualizarClasificacionDto,
  ) {
    return this.clasificaciones.actualizar(id, body);
  }
}
