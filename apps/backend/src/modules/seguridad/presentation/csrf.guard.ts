import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { SecurityTokenService } from '../infrastructure/security-token.service';
import { CookieService } from './cookie.service';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly tokens: SecurityTokenService,
    private readonly cookies: CookieService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const header = request.get('x-csrf-token');
    if (!this.tokens.equalCsrf(this.cookies.csrfToken(request), header)) {
      throw new UnauthorizedException('Token CSRF inválido.');
    }
    return true;
  }
}
