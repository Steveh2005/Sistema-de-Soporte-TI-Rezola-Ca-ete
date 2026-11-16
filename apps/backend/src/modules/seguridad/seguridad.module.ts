import { Module } from '@nestjs/common';
import { AutenticacionService } from './application/autenticacion.service';
import { ScryptPasswordHasher } from './infrastructure/scrypt-password-hasher';
import { SecurityTokenService } from './infrastructure/security-token.service';
import { SeguridadRepository } from './infrastructure/seguridad.repository';
import { AutenticacionController } from './presentation/autenticacion.controller';
import { AdministracionUsuariosController } from './presentation/administracion-usuarios.controller';
import { AdministracionUsuariosService } from './application/administracion-usuarios.service';
import { CookieService } from './presentation/cookie.service';
import { CsrfGuard } from './presentation/csrf.guard';
import { PermissionGuard } from './presentation/permission.guard';
import { SessionAuthGuard } from './presentation/session-auth.guard';

@Module({
  controllers: [AutenticacionController, AdministracionUsuariosController],
  providers: [
    AutenticacionService,
    AdministracionUsuariosService,
    CookieService,
    ScryptPasswordHasher,
    SecurityTokenService,
    SeguridadRepository,
    SessionAuthGuard,
    PermissionGuard,
    CsrfGuard,
  ],
  exports: [
    AutenticacionService,
    CookieService,
    SecurityTokenService,
    SessionAuthGuard,
    PermissionGuard,
    CsrfGuard,
  ],
})
export class SeguridadModule {}
