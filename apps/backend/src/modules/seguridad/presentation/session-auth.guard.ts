import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AutenticacionService } from '../application/autenticacion.service';
import { CookieService } from './cookie.service';
import type { AuthenticatedRequest } from './security-context';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly authentication: AutenticacionService,
    private readonly cookies: CookieService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const current = await this.authentication.me(this.cookies.sessionToken(request));
    (request as AuthenticatedRequest).currentUser = current;
    return true;
  }
}
