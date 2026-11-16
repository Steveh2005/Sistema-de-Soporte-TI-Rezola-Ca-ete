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
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import { ComponentesService } from '../application/componentes.service';
import {
  ActualizarComponenteDto,
  ComponentesPageResponseDto,
  ComponentesQueryDto,
  ComponenteResponseDto,
  CrearComponenteDto,
} from './stock.dtos';
import { StockExceptionFilter } from './stock-exception.filter';

@ApiCookieAuth()
@ApiTags('stock')
@UseFilters(StockExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('componentes-accesorios')
export class ComponentesController {
  constructor(private readonly componentes: ComponentesService) {}
  @Get()
  @RequirePermission('stock.componentes.consultar')
  @ApiOkResponse({ type: ComponentesPageResponseDto })
  listar(@Query() query: ComponentesQueryDto) {
    return this.componentes.listar(query.page, query.pageSize, query.search, query.tipoId);
  }
  @Get(':componenteId')
  @RequirePermission('stock.componentes.consultar')
  @ApiOkResponse({ type: ComponenteResponseDto })
  obtener(@Param('componenteId', ParseIntPipe) id: number) {
    return this.componentes.obtener(id);
  }
  @Post()
  @UseGuards(CsrfGuard)
  @RequirePermission('stock.componentes.crear')
  @ApiCreatedResponse({ type: ComponenteResponseDto })
  crear(@Body() body: CrearComponenteDto) {
    return this.componentes.crear(body);
  }
  @Patch(':componenteId')
  @UseGuards(CsrfGuard)
  @RequirePermission('stock.componentes.actualizar')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ComponenteResponseDto })
  actualizar(
    @Param('componenteId', ParseIntPipe) id: number,
    @Body() body: ActualizarComponenteDto,
  ) {
    return this.componentes.actualizar(id, body);
  }
}
