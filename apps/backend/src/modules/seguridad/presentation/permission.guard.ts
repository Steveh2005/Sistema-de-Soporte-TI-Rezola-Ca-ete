import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './security-context';
import { REQUIRED_PERMISSION } from './require-permission.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const metadata = this.reflector.getAllAndOverride<string | readonly string[] | undefined>(
      REQUIRED_PERMISSION,
      [context.getHandler(), context.getClass()],
    );
    if (!metadata) return true;
    const permissions = typeof metadata === 'string' ? [metadata] : metadata;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const isAdministrator = request.currentUser.roles.some(
      (role) => role.codigo.toLowerCase() === 'administrador',
    );
    const isReadOnlyPermission = permissions.every((permission) => permission.endsWith('.consultar'));
    if (isAdministrator && isReadOnlyPermission) return true;
    if (!permissions.every((permission) => request.currentUser.permisos.includes(permission))) {
      throw new ForbiddenException('No cuenta con el permiso requerido.');
    }
    return true;
  }
}
