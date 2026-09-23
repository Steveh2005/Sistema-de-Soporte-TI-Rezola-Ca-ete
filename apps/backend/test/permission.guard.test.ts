import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { PermissionGuard } from '../src/modules/seguridad/presentation/permission.guard';
import {
  RequirePermission,
  RequirePermissions,
} from '../src/modules/seguridad/presentation/require-permission.decorator';

@Controller('permission-guard-test')
@UseGuards(PermissionGuard)
class PermissionGuardTestController {
  @Get('single')
  @RequirePermission('permission.a')
  single() {
    return { ok: true };
  }

  @Get('and')
  @RequirePermissions('permission.a', 'permission.b')
  and() {
    return { ok: true };
  }

  @Get('none')
  none() {
    return { ok: true };
  }

  @Get('override')
  @RequirePermission('permission.b')
  override() {
    return { ok: true };
  }
}

@Controller('permission-guard-class-test')
@UseGuards(PermissionGuard)
@RequirePermission('permission.a')
class ClassPermissionGuardTestController {
  @Get('override')
  @RequirePermission('permission.b')
  override() {
    return { ok: true };
  }
}

describe('PermissionGuard', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PermissionGuardTestController, ClassPermissionGuardTestController],
      providers: [PermissionGuard, Reflector],
    }).compile();
    app = module.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      const authenticatedRequest = req as Request & { currentUser: { permisos: string[] } };
      authenticatedRequest.currentUser = {
        permisos: String(req.headers['x-test-permissions'] ?? '')
          .split(',')
          .filter(Boolean),
      };
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('preserva RequirePermission con metadata string', async () => {
    await request(app.getHttpServer())
      .get('/permission-guard-test/single')
      .set('x-test-permissions', 'permission.a')
      .expect(200);
    await request(app.getHttpServer()).get('/permission-guard-test/single').expect(403);
  });

  it('exige todos los permisos de RequirePermissions', async () => {
    await request(app.getHttpServer())
      .get('/permission-guard-test/and')
      .set('x-test-permissions', 'permission.a,permission.b')
      .expect(200);
    await request(app.getHttpServer())
      .get('/permission-guard-test/and')
      .set('x-test-permissions', 'permission.a')
      .expect(403);
    await request(app.getHttpServer())
      .get('/permission-guard-test/and')
      .set('x-test-permissions', 'permission.b')
      .expect(403);
    await request(app.getHttpServer()).get('/permission-guard-test/and').expect(403);
  });

  it('permite endpoints sin metadata y mantiene override método sobre clase', async () => {
    await request(app.getHttpServer()).get('/permission-guard-test/none').expect(200);
    await request(app.getHttpServer())
      .get('/permission-guard-class-test/override')
      .set('x-test-permissions', 'permission.b')
      .expect(200);
    await request(app.getHttpServer())
      .get('/permission-guard-class-test/override')
      .set('x-test-permissions', 'permission.a')
      .expect(403);
  });
});
