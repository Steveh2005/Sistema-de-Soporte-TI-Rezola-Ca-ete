import { Module } from '@nestjs/common';
import { AutenticacionService } from './application/autenticacion.service';
import { ScryptPasswordHasher } from './infrastructure/scrypt-password-hasher';
import { SecurityTokenService } from './infrastructure/security-token.service';
import { SeguridadRepository } from './infrastructure/seguridad.repository';
import { AutenticacionController } from './presentation/autenticacion.controller';
import { CookieService } from './presentation/cookie.service';

@Module({
  controllers: [AutenticacionController],
  providers: [
    AutenticacionService,
    CookieService,
    ScryptPasswordHasher,
    SecurityTokenService,
    SeguridadRepository,
  ],
  exports: [AutenticacionService],
})
export class SeguridadModule {}
