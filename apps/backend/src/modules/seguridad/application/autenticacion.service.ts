import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { BootstrapAdministradorInput, SesionActual } from '../domain/seguridad.models';
import { ScryptPasswordHasher } from '../infrastructure/scrypt-password-hasher';
import { SecurityTokenService } from '../infrastructure/security-token.service';
import { SeguridadRepository } from '../infrastructure/seguridad.repository';
import { DatabaseService } from '../../../infrastructure/database/database.service';

export const GENERIC_LOGIN_MESSAGE = 'Usuario o contraseña inválidos.';

@Injectable()
export class AutenticacionService {
  constructor(
    private readonly repository: SeguridadRepository,
    private readonly passwordHasher: ScryptPasswordHasher,
    private readonly tokens: SecurityTokenService,
    private readonly database: DatabaseService,
  ) {}

  async login(
    rawUsername: string,
    password: string,
    userAgent: string | null,
  ): Promise<{ sessionToken: string; current: SesionActual }> {
    const username = rawUsername.trim().toLowerCase();
    const credential = await this.repository.findCredential(username);
    if (!credential) {
      await this.passwordHasher.verifyDummy(password);
      throw new UnauthorizedException(GENERIC_LOGIN_MESSAGE);
    }

    const now = new Date();
    const administrativelyAvailable =
      credential.estadoCuenta === 'ACTIVA' && credential.estadoPersona === 'ACTIVO';
    const temporarilyLocked = credential.bloqueadoHasta !== null && credential.bloqueadoHasta > now;
    const expiredTemporaryPassword =
      credential.debeCambiarPassword &&
      credential.fechaExpiracionTemporal !== null &&
      credential.fechaExpiracionTemporal <= now;
    if (!administrativelyAvailable || temporarilyLocked || expiredTemporaryPassword) {
      await this.passwordHasher.verifyDummy(password);
      await this.repository.rejectLogin(credential.cuentaId, false);
      throw new UnauthorizedException(GENERIC_LOGIN_MESSAGE);
    }

    if (!(await this.passwordHasher.verify(password, credential.hashScrypt))) {
      await this.repository.rejectLogin(credential.cuentaId, true);
      throw new UnauthorizedException(GENERIC_LOGIN_MESSAGE);
    }

    const session = this.tokens.newSession(now);
    await this.repository.createSession(credential.cuentaId, session, userAgent);
    const current = await this.repository.currentSession(session.tokenHash, now);
    if (!current) throw new UnauthorizedException(GENERIC_LOGIN_MESSAGE);
    return { sessionToken: session.token, current };
  }

  async logout(sessionToken: string | undefined): Promise<void> {
    if (!sessionToken) return;
    await this.repository.revokeSession(this.tokens.hashSessionToken(sessionToken));
  }

  async me(sessionToken: string | undefined): Promise<SesionActual> {
    if (!sessionToken) throw new UnauthorizedException('Sesión no válida.');
    const current = await this.repository.currentSession(
      this.tokens.hashSessionToken(sessionToken),
    );
    if (!current) throw new UnauthorizedException('Sesión no válida.');
    return current;
  }

  async cambiarPassword(cuentaId: number, password: string): Promise<void> {
    const hash = await this.passwordHasher.hash(password);
    await this.database.transaction(async (runner) => {
      await runner.query(
        `UPDATE seg.credencial_local SET hash_scrypt=@1,debe_cambiar_password=0,
         fecha_cambio=SYSUTCDATETIME(),
         fecha_expiracion_temporal=NULL,
         fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL WHERE cuenta_usuario_id=@0;`,
        [cuentaId, hash],
      );
      await runner.query(
        `INSERT INTO aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle,valores_anteriores,valores_nuevos,contexto_tecnico,operacion_id)
         VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'SEGURIDAD','CAMBIAR_PASSWORD','CuentaUsuario',CONVERT(NVARCHAR(200),@0),'EXITO',NULL,NULL,NULL,NULL,NULL);`,
        [cuentaId],
      );
    });
  }

  hashPassword(password: string): Promise<string> {
    return this.passwordHasher.hash(password);
  }

  bootstrap(input: BootstrapAdministradorInput): Promise<'CREATED' | 'ALREADY_BOOTSTRAPPED'> {
    return this.repository.bootstrapAdministrator(input);
  }
}
