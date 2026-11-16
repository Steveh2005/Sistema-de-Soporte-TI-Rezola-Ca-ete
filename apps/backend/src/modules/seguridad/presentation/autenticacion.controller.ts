import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AutenticacionService } from '../application/autenticacion.service';
import { SecurityTokenService } from '../infrastructure/security-token.service';
import { CookieService } from './cookie.service';
import { LoginRequestDto } from './login-request.dto';
import { SesionActualResponseDto } from './sesion-actual-response.dto';
import { CambiarPasswordDto } from './cambiar-password.dto';
import { SessionAuthGuard } from './session-auth.guard';
import { CsrfGuard } from './csrf.guard';
import type { AuthenticatedRequest } from './security-context';

@ApiTags('auth')
@Controller('auth')
export class AutenticacionController {
  constructor(
    private readonly authentication: AutenticacionService,
    private readonly cookies: CookieService,
    private readonly tokens: SecurityTokenService,
  ) {}

  @Get('csrf')
  @ApiOperation({ summary: 'Emite un token CSRF double-submit' })
  @ApiOkResponse({ schema: { properties: { csrfToken: { type: 'string' } } } })
  csrf(@Res({ passthrough: true }) response: Response): { csrfToken: string } {
    const csrfToken = this.tokens.newCsrfToken();
    this.cookies.setCsrf(response, csrfToken);
    return { csrfToken };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inicia una sesión local server-side' })
  @ApiOkResponse({ type: SesionActualResponseDto })
  @ApiUnauthorizedResponse({ description: 'Credenciales o CSRF inválidos' })
  async login(
    @Body() body: LoginRequestDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Headers('x-csrf-token') csrfHeader: string | undefined,
  ): Promise<SesionActualResponseDto> {
    this.assertCsrf(request, csrfHeader);
    const result = await this.authentication.login(
      body.nombreUsuario,
      body.password,
      request.get('user-agent')?.slice(0, 1000) ?? null,
    );
    this.cookies.setSession(response, result.sessionToken);
    this.cookies.setCsrf(response, this.tokens.newCsrfToken());
    return result.current;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Revoca la sesión actual' })
  @ApiNoContentResponse()
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Headers('x-csrf-token') csrfHeader: string | undefined,
  ): Promise<void> {
    this.assertCsrf(request, csrfHeader);
    await this.authentication.logout(this.cookies.sessionToken(request));
    this.cookies.clearSession(response);
    this.cookies.setCsrf(response, this.tokens.newCsrfToken());
  }

  @Get('me')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Obtiene identidad y permisos efectivos de la sesión' })
  @ApiOkResponse({ type: SesionActualResponseDto })
  @ApiUnauthorizedResponse({ description: 'Sesión ausente, expirada o revocada' })
  me(@Req() request: Request): Promise<SesionActualResponseDto> {
    return this.authentication.me(this.cookies.sessionToken(request));
  }

  @Post('cambio-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionAuthGuard, CsrfGuard)
  async cambioPassword(
    @Req() request: AuthenticatedRequest,
    @Body() body: CambiarPasswordDto,
  ): Promise<void> {
    await this.authentication.cambiarPassword(request.currentUser.cuentaId, body.password);
  }

  private assertCsrf(request: Request, header: string | undefined): void {
    if (!this.tokens.equalCsrf(this.cookies.csrfToken(request), header)) {
      throw new UnauthorizedException('Token CSRF inválido.');
    }
  }
}
