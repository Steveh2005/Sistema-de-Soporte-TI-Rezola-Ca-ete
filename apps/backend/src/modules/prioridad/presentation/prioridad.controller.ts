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
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import { PoliticaPrioridadService } from '../application/politica-prioridad.service';
import {
  ActivarPoliticaPrioridadDto,
  ActivarPoliticaPrioridadResponseDto,
  ActualizarPoliticaPrioridadDto,
  ActualizarReglaPrioridadDto,
  CrearPoliticaPrioridadDto,
  CrearReglaPrioridadDto,
  PoliticaPrioridadCommandResponseDto,
  PoliticaPrioridadDetalleResponseDto,
  PoliticaPrioridadResponseDto,
  ReglaPrioridadCommandResponseDto,
  ReglaPrioridadResponseDto,
} from './prioridad.dtos';
import { PrioridadExceptionFilter } from './prioridad-exception.filter';

@ApiCookieAuth()
@UseFilters(PrioridadExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiTags('prioridad-politicas')
@Controller('politicas-prioridad')
export class PoliticasPrioridadController {
  constructor(private readonly politicas: PoliticaPrioridadService) {}

  @Get()
  @RequirePermission('prioridad.politicas.consultar')
  @ApiOkResponse({ type: PoliticaPrioridadResponseDto, isArray: true })
  listar() {
    return this.politicas.listar();
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermission('prioridad.politicas.administrar')
  @ApiCreatedResponse({ type: PoliticaPrioridadCommandResponseDto })
  crear(@Body() body: CrearPoliticaPrioridadDto) {
    return this.politicas.crear(body);
  }

  @Get(':politicaId')
  @RequirePermission('prioridad.politicas.consultar')
  @ApiOkResponse({ type: PoliticaPrioridadDetalleResponseDto })
  obtener(@Param('politicaId', ParseIntPipe) politicaId: number) {
    return this.politicas.obtenerPorId(politicaId);
  }

  @Patch(':politicaId')
  @UseGuards(CsrfGuard)
  @RequirePermission('prioridad.politicas.administrar')
  @ApiOkResponse({ type: PoliticaPrioridadCommandResponseDto })
  actualizar(
    @Param('politicaId', ParseIntPipe) politicaId: number,
    @Body() body: ActualizarPoliticaPrioridadDto,
  ) {
    return this.politicas.actualizar(politicaId, body);
  }

  @Get(':politicaId/reglas')
  @RequirePermission('prioridad.politicas.consultar')
  @ApiOkResponse({ type: ReglaPrioridadResponseDto, isArray: true })
  async listarReglas(@Param('politicaId', ParseIntPipe) politicaId: number) {
    return (await this.politicas.obtenerPorId(politicaId)).reglas;
  }

  @Post(':politicaId/reglas')
  @UseGuards(CsrfGuard)
  @RequirePermission('prioridad.politicas.administrar')
  @ApiCreatedResponse({ type: ReglaPrioridadCommandResponseDto })
  crearRegla(
    @Param('politicaId', ParseIntPipe) politicaId: number,
    @Body() body: CrearReglaPrioridadDto,
  ) {
    return this.politicas.crearRegla(politicaId, body);
  }

  @Patch(':politicaId/reglas/:reglaId')
  @UseGuards(CsrfGuard)
  @RequirePermission('prioridad.politicas.administrar')
  @ApiOkResponse({ type: ReglaPrioridadCommandResponseDto })
  actualizarRegla(
    @Param('politicaId', ParseIntPipe) politicaId: number,
    @Param('reglaId', ParseIntPipe) reglaId: number,
    @Body() body: ActualizarReglaPrioridadDto,
  ) {
    return this.politicas.actualizarRegla(politicaId, reglaId, body);
  }

  @Post(':politicaId/activar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('prioridad.politicas.administrar')
  @ApiOkResponse({ type: ActivarPoliticaPrioridadResponseDto })
  async activar(
    @Param('politicaId', ParseIntPipe) politicaId: number,
    @Body() body: ActivarPoliticaPrioridadDto,
  ) {
    const resultado = await this.politicas.activar(politicaId, body.version);
    return { ...resultado, estado: 'ACTIVA' as const };
  }
}
