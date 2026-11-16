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
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import {
  ActivarFuncionInstitucionalUseCase,
  ActualizarPersonaUseCase,
  ActivarUbicacionFisicaUseCase,
  ActivarUnidadOrganizacionalUseCase,
  ActualizarFuncionInstitucionalUseCase,
  ActualizarUbicacionFisicaUseCase,
  ActualizarUnidadOrganizacionalUseCase,
  AsignarFuncionInstitucionalUseCase,
  AsignarPersonaAUnidadUseCase,
  CambiarUbicacionPadreUseCase,
  CambiarUnidadPadreUseCase,
  CrearFuncionInstitucionalUseCase,
  CrearPersonaUseCase,
  CrearUbicacionFisicaUseCase,
  CrearUnidadOrganizacionalUseCase,
  FinalizarAsignacionFuncionInstitucionalUseCase,
  FinalizarAsignacionOrganizacionalUseCase,
  InactivarFuncionInstitucionalUseCase,
  InactivarUbicacionFisicaUseCase,
  InactivarUnidadOrganizacionalUseCase,
  OrganizacionQueryService,
  ReasignarPersonaAUnidadUseCase,
  RegistrarAliasUnidadUseCase,
} from '../application/organizacion.use-cases';
import type { ActorOperacion } from '../domain/organizacion.models';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import {
  AliasUnidadResponseDto,
  ActualizarPersonaDto,
  ActualizarFuncionDto,
  ActualizarUbicacionDto,
  ActualizarUnidadDto,
  AsignarFuncionDto,
  AsignarPersonaUnidadDto,
  AsignacionFuncionResponseDto,
  AsignacionOrganizacionalResponseDto,
  CambiarPadreDto,
  CrearFuncionDto,
  CrearPersonaDto,
  CrearUbicacionDto,
  CrearUnidadDto,
  FinalizarAsignacionDto,
  FuncionResponseDto,
  FuncionesPageResponseDto,
  HistoricalQueryDto,
  PaginationQueryDto,
  PersonasPageResponseDto,
  PersonaResponseDto,
  ReasignarPersonaDto,
  RegistrarAliasDto,
  UbicacionResponseDto,
  UbicacionesPageResponseDto,
  UnidadResponseDto,
  UnidadesPageResponseDto,
  VersionCommandDto,
} from './organizacion.dtos';
import { OrganizacionExceptionFilter } from './organizacion-exception.filter';

function actor(request: AuthenticatedRequest): ActorOperacion {
  return { cuentaId: request.currentUser.cuentaId, operationId: randomUUID() };
}

@ApiCookieAuth()
@UseFilters(OrganizacionExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiConflictResponse({ description: 'Conflicto de estado, versión, duplicidad o jerarquía' })
@ApiNotFoundResponse({ description: 'Recurso no encontrado' })
@ApiTags('organizacion-unidades')
@Controller('unidades-organizacionales')
export class UnidadesOrganizacionalesController {
  constructor(
    private readonly queries: OrganizacionQueryService,
    private readonly createUnit: CrearUnidadOrganizacionalUseCase,
    private readonly updateUnit: ActualizarUnidadOrganizacionalUseCase,
    private readonly changeParent: CambiarUnidadPadreUseCase,
    private readonly activate: ActivarUnidadOrganizacionalUseCase,
    private readonly deactivate: InactivarUnidadOrganizacionalUseCase,
    private readonly addAlias: RegistrarAliasUnidadUseCase,
  ) {}

  @Get()
  @RequirePermission('organizacion.consultar')
  @ApiOperation({ summary: 'Lista y busca unidades organizacionales' })
  @ApiOkResponse({ type: UnidadesPageResponseDto })
  list(@Query() query: PaginationQueryDto) {
    return this.queries.unidades(query.page, query.pageSize, query.search);
  }

  @Get('arbol')
  @RequirePermission('organizacion.consultar')
  @ApiOperation({ summary: 'Consulta el árbol de unidades' })
  @ApiOkResponse({ type: UnidadResponseDto, isArray: true })
  tree() {
    return this.queries.arbolUnidades();
  }

  @Get(':unidadId')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: UnidadResponseDto })
  detail(@Param('unidadId', ParseIntPipe) id: number) {
    return this.queries.unidad(id);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiCreatedResponse({ type: UnidadResponseDto })
  create(@Body() body: CrearUnidadDto, @Req() request: AuthenticatedRequest) {
    return this.createUnit.execute(body, actor(request));
  }

  @Patch(':unidadId')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UnidadResponseDto })
  update(
    @Param('unidadId', ParseIntPipe) id: number,
    @Body() body: ActualizarUnidadDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.updateUnit.execute(id, body, actor(request));
  }

  @Post(':unidadId/cambio-padre')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UnidadResponseDto })
  changeUnitParent(
    @Param('unidadId', ParseIntPipe) id: number,
    @Body() body: CambiarPadreDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.changeParent.execute(id, body.padreId ?? null, body.version, actor(request));
  }

  @Post(':unidadId/activacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UnidadResponseDto })
  activateUnit(
    @Param('unidadId', ParseIntPipe) id: number,
    @Body() body: VersionCommandDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.activate.execute(id, body.version, actor(request));
  }

  @Post(':unidadId/inactivacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UnidadResponseDto })
  deactivateUnit(
    @Param('unidadId', ParseIntPipe) id: number,
    @Body() body: VersionCommandDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.deactivate.execute(id, body.version, actor(request));
  }

  @Get(':unidadId/aliases')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: AliasUnidadResponseDto, isArray: true })
  aliases(@Param('unidadId', ParseIntPipe) id: number, @Query('search') search?: string) {
    return this.queries.aliases(id, search);
  }

  @Post(':unidadId/aliases')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiCreatedResponse({ type: AliasUnidadResponseDto })
  addUnitAlias(
    @Param('unidadId', ParseIntPipe) id: number,
    @Body() body: RegistrarAliasDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.addAlias.execute(id, body.alias, actor(request));
  }

  @Get(':unidadId/personas')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: PersonasPageResponseDto })
  people(@Param('unidadId', ParseIntPipe) id: number, @Query() query: HistoricalQueryDto) {
    return this.queries.personasUnidad(id, query.en, query.page, query.pageSize);
  }
}

@ApiCookieAuth()
@UseFilters(OrganizacionExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiConflictResponse({ description: 'Conflicto de estado, versión o jerarquía' })
@ApiNotFoundResponse({ description: 'Ubicación no encontrada' })
@ApiTags('organizacion-ubicaciones')
@Controller('ubicaciones-fisicas')
export class UbicacionesFisicasController {
  constructor(
    private readonly queries: OrganizacionQueryService,
    private readonly createLocation: CrearUbicacionFisicaUseCase,
    private readonly updateLocation: ActualizarUbicacionFisicaUseCase,
    private readonly changeParent: CambiarUbicacionPadreUseCase,
    private readonly activate: ActivarUbicacionFisicaUseCase,
    private readonly deactivate: InactivarUbicacionFisicaUseCase,
  ) {}

  @Get()
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: UbicacionesPageResponseDto })
  list(@Query() query: PaginationQueryDto) {
    return this.queries.ubicaciones(query.page, query.pageSize, query.search);
  }

  @Get('arbol')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: UbicacionResponseDto, isArray: true })
  tree() {
    return this.queries.arbolUbicaciones();
  }

  @Get(':ubicacionId')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: UbicacionResponseDto })
  detail(@Param('ubicacionId', ParseIntPipe) id: number) {
    return this.queries.ubicacion(id);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiCreatedResponse({ type: UbicacionResponseDto })
  create(@Body() body: CrearUbicacionDto, @Req() request: AuthenticatedRequest) {
    return this.createLocation.execute(body, actor(request));
  }

  @Patch(':ubicacionId')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UbicacionResponseDto })
  update(
    @Param('ubicacionId', ParseIntPipe) id: number,
    @Body() body: ActualizarUbicacionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.updateLocation.execute(id, body, actor(request));
  }

  @Post(':ubicacionId/cambio-padre')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UbicacionResponseDto })
  changeLocationParent(
    @Param('ubicacionId', ParseIntPipe) id: number,
    @Body() body: CambiarPadreDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.changeParent.execute(id, body.padreId ?? null, body.version, actor(request));
  }

  @Post(':ubicacionId/activacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UbicacionResponseDto })
  activateLocation(
    @Param('ubicacionId', ParseIntPipe) id: number,
    @Body() body: VersionCommandDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.activate.execute(id, body.version, actor(request));
  }

  @Post(':ubicacionId/inactivacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: UbicacionResponseDto })
  deactivateLocation(
    @Param('ubicacionId', ParseIntPipe) id: number,
    @Body() body: VersionCommandDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.deactivate.execute(id, body.version, actor(request));
  }
}

@ApiCookieAuth()
@UseFilters(OrganizacionExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiConflictResponse({ description: 'Conflicto temporal o de estado' })
@ApiTags('organizacion-personas')
@Controller()
export class PersonasOrganizacionController {
  constructor(
    private readonly queries: OrganizacionQueryService,
    private readonly create: CrearPersonaUseCase,
    private readonly update: ActualizarPersonaUseCase,
    private readonly reassign: ReasignarPersonaAUnidadUseCase,
  ) {}

  @Get('personas')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: PersonasPageResponseDto })
  list(@Query() query: PaginationQueryDto) {
    return this.queries.personas(query.page, query.pageSize, query.search);
  }

  @Post('personas')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.personas.asignar')
  @ApiCreatedResponse({ type: PersonaResponseDto })
  createPerson(@Body() body: CrearPersonaDto, @Req() request: AuthenticatedRequest) {
    return this.create.execute(body, actor(request));
  }

  @Get('personas/:personaId')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: PersonaResponseDto })
  person(@Param('personaId', ParseIntPipe) id: number) {
    return this.queries.persona(id);
  }

  @Patch('personas/:personaId')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.personas.asignar')
  @ApiOkResponse({ type: PersonaResponseDto })
  updatePerson(
    @Param('personaId', ParseIntPipe) id: number,
    @Body() body: ActualizarPersonaDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.update.execute(id, body, actor(request));
  }

  @Get('personas/:personaId/asignaciones-organizacionales')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: AsignacionOrganizacionalResponseDto, isArray: true })
  organizationHistory(@Param('personaId', ParseIntPipe) id: number) {
    return this.queries.historialOrganizacional(id);
  }

  @Post('personas/:personaId/reasignacion-organizacional')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.personas.asignar')
  @ApiOkResponse({ type: AsignacionOrganizacionalResponseDto })
  reassignPerson(
    @Param('personaId', ParseIntPipe) id: number,
    @Body() body: ReasignarPersonaDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.reassign.execute(id, body, actor(request));
  }

  @Get('personas/:personaId/asignaciones-funciones-institucionales')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: AsignacionFuncionResponseDto, isArray: true })
  functionHistory(@Param('personaId', ParseIntPipe) id: number) {
    return this.queries.historialFunciones(id);
  }
}

@ApiCookieAuth()
@UseFilters(OrganizacionExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiConflictResponse({ description: 'Conflicto temporal o asignación cerrada' })
@ApiTags('organizacion-asignaciones')
@Controller()
export class AsignacionesOrganizacionController {
  constructor(
    private readonly assignUnit: AsignarPersonaAUnidadUseCase,
    private readonly finishUnit: FinalizarAsignacionOrganizacionalUseCase,
    private readonly assignFunction: AsignarFuncionInstitucionalUseCase,
    private readonly finishFunction: FinalizarAsignacionFuncionInstitucionalUseCase,
  ) {}

  @Post('asignaciones-organizacionales')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.personas.asignar')
  @ApiCreatedResponse({ type: AsignacionOrganizacionalResponseDto })
  assignPerson(@Body() body: AsignarPersonaUnidadDto, @Req() request: AuthenticatedRequest) {
    return this.assignUnit.execute(body, actor(request));
  }

  @Post('asignaciones-organizacionales/:asignacionId/finalizacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.personas.asignar')
  @ApiOkResponse({ type: AsignacionOrganizacionalResponseDto })
  finishPersonAssignment(
    @Param('asignacionId', ParseIntPipe) id: number,
    @Body() body: FinalizarAsignacionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.finishUnit.execute(id, body.vigenteHasta, actor(request));
  }

  @Post('asignaciones-funciones-institucionales')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.funciones.asignar')
  @ApiCreatedResponse({ type: AsignacionFuncionResponseDto })
  assignInstitutionalFunction(
    @Body() body: AsignarFuncionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.assignFunction.execute(body, actor(request));
  }

  @Post('asignaciones-funciones-institucionales/:asignacionId/finalizacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.funciones.asignar')
  @ApiOkResponse({ type: AsignacionFuncionResponseDto })
  finishInstitutionalFunction(
    @Param('asignacionId', ParseIntPipe) id: number,
    @Body() body: FinalizarAsignacionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.finishFunction.execute(id, body.vigenteHasta, actor(request));
  }
}

@ApiCookieAuth()
@UseFilters(OrganizacionExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@ApiConflictResponse({ description: 'Conflicto de estado, versión, código o temporalidad' })
@ApiNotFoundResponse({ description: 'Función no encontrada' })
@ApiTags('organizacion-funciones')
@Controller('funciones-institucionales')
export class FuncionesInstitucionalesController {
  constructor(
    private readonly queries: OrganizacionQueryService,
    private readonly createFunction: CrearFuncionInstitucionalUseCase,
    private readonly updateFunction: ActualizarFuncionInstitucionalUseCase,
    private readonly activate: ActivarFuncionInstitucionalUseCase,
    private readonly deactivate: InactivarFuncionInstitucionalUseCase,
  ) {}

  @Get()
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: FuncionesPageResponseDto })
  list(@Query() query: PaginationQueryDto) {
    return this.queries.funciones(query.page, query.pageSize, query.search);
  }

  @Get(':funcionId')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: FuncionResponseDto })
  detail(@Param('funcionId', ParseIntPipe) id: number) {
    return this.queries.funcion(id);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiCreatedResponse({ type: FuncionResponseDto })
  create(@Body() body: CrearFuncionDto, @Req() request: AuthenticatedRequest) {
    return this.createFunction.execute(body, actor(request));
  }

  @Patch(':funcionId')
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: FuncionResponseDto })
  update(
    @Param('funcionId', ParseIntPipe) id: number,
    @Body() body: ActualizarFuncionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.updateFunction.execute(id, body, actor(request));
  }

  @Post(':funcionId/activacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: FuncionResponseDto })
  activateFunction(
    @Param('funcionId', ParseIntPipe) id: number,
    @Body() body: VersionCommandDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.activate.execute(id, body.version, actor(request));
  }

  @Post(':funcionId/inactivacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @RequirePermission('organizacion.estructura.administrar')
  @ApiOkResponse({ type: FuncionResponseDto })
  deactivateFunction(
    @Param('funcionId', ParseIntPipe) id: number,
    @Body() body: VersionCommandDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.deactivate.execute(id, body.version, actor(request));
  }

  @Get(':funcionId/personas')
  @RequirePermission('organizacion.consultar')
  @ApiOkResponse({ type: PersonasPageResponseDto })
  people(@Param('funcionId', ParseIntPipe) id: number, @Query() query: HistoricalQueryDto) {
    return this.queries.personasFuncion(id, query.en, query.page, query.pageSize);
  }
}
