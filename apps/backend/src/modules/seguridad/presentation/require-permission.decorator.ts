import { SetMetadata } from '@nestjs/common';

export const REQUIRED_PERMISSION = 'rezola.required-permission';

export const RequirePermission = (permission: string): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_PERMISSION, permission);

export const RequirePermissions = (
  firstPermission: string,
  ...otherPermissions: string[]
): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_PERMISSION, [firstPermission, ...otherPermissions] as const);
