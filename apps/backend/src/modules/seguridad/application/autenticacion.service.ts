import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { BootstrapAdministradorInput, SesionActual } from '../domain/seguridad.models';
import { ScryptPasswordHasher } from '../infrastructure/scrypt-password-hasher';
import { SecurityTokenService } from '../infrastructure/security-token.service';
import { SeguridadRepository } from '../infrastructure/seguridad.repository';

export const GENERIC_LOGIN_MESSAGE = 'Usuario o contraseña inválidos.';

@Injectable()
export class AutenticacionService {
  constructor(
    private readonly repository: SeguridadRepository,
    private readonly passwordHasher: ScryptPasswordHasher,
    private readonly tokens: SecurityTokenService,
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
    if (!administrativelyAvailable || temporarilyLocked) {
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

  hashPassword(password: string): Promise<string> {
    return this.passwordHasher.hash(password);
  }

  bootstrap(input: BootstrapAdministradorInput): Promise<'CREATED' | 'ALREADY_BOOTSTRAPPED'> {
    return this.repository.bootstrapAdministrator(input);
  }
}
