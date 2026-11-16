import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const allowedM02Databases = new Set([
  'REZOLA_SOPORTE_TI_M02_TEST',
  'REZOLA_SOPORTE_TI_INTEGRATION_TEST',
]);
const isApprovedM02Target =
  allowedM02Databases.has(process.env.MIGRATION_SQL_DATABASE ?? '') &&
  process.env.SQL_DATABASE === process.env.MIGRATION_SQL_DATABASE &&
  process.env.REZOLA_SQL_TEST_APPROVED === 'true';
const integration =
  process.env.USUARIOS_SQL_INTEGRATION === 'true' &&
  process.env.M02_SQL_ISOLATED === 'true' &&
  isApprovedM02Target
    ? describe
    : describe.skip;

integration('M02 administración de usuarios con SQL Server de desarrollo', () => {
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let personAvailableId = 0;
  let personDuplicateId = 0;
  let personInactiveId = 0;
  let createdAccountId = 0;
  let createdUsername = '';
  const suffix = randomBytes(6).toString('hex');
  const adminUsername = `m02_it_admin_${suffix}`;
  const operatorUsername = `m02_it_operator_${suffix}`;
  const password = randomBytes(32).toString('base64url');

  const agentFor = async (username: string, rawPassword = password) => {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/api/v1/auth/csrf').expect(200);
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ nombreUsuario: username, password: rawPassword })
      .expect(200);
    return agent;
  };

  beforeAll(async () => {
    if (!isApprovedM02Target || process.env.M02_SQL_ISOLATED !== 'true') {
      throw new Error(
        'Las pruebas M02 requieren una base aislada incluida en la lista cerrada y aprobada explícitamente.',
      );
    }
    const hash = await new ScryptPasswordHasher().hash(password);
    pool = await new sql.ConnectionPool({
      server: process.env.MIGRATION_SQL_SERVER!,
      port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
      database: process.env.MIGRATION_SQL_DATABASE!,
      user: process.env.MIGRATION_SQL_USER!,
      password: process.env.MIGRATION_SQL_PASSWORD!,
      options: { encrypt: true, trustServerCertificate: true },
    }).connect();
    const result = await pool
      .request()
      .input('suffix', sql.VarChar(20), suffix)
      .input('admin', sql.VarChar(100), adminUsername)
      .input('operator', sql.VarChar(100), operatorUsername)
      .input('hash', sql.VarChar(255), hash).query(`
      DECLARE @now DATETIME2(0)=SYSUTCDATETIME(), @adminRole INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador' AND estado='ACTIVO'), @otherRole INT=(SELECT TOP 1 rol_sistema_id FROM seg.rol_sistema WHERE codigo<>'administrador' AND estado='ACTIVO' ORDER BY rol_sistema_id);
      IF @adminRole IS NULL OR @otherRole IS NULL THROW 51000, 'Faltan roles activos para M02.', 1;
      INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(N'M02 IT Admin',@suffix,N'Fixture M02 temporal','ACTIVO'); DECLARE @pAdmin INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion) VALUES(@pAdmin,@admin,'ACTIVA',@now,NULL,@now); DECLARE @cAdmin INT=SCOPE_IDENTITY();
      INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos,ultimo_fallo,bloqueado_hasta) VALUES(@cAdmin,@hash,0,@now,0,NULL,NULL);
      INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo) VALUES(@cAdmin,@adminRole,@now,NULL,N'Fixture M02 temporal');
      INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(N'M02 IT Operador',@suffix,N'Fixture M02 temporal','ACTIVO'); DECLARE @pOperator INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion) VALUES(@pOperator,@operator,'ACTIVA',@now,NULL,@now); DECLARE @cOperator INT=SCOPE_IDENTITY();
      INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos,ultimo_fallo,bloqueado_hasta) VALUES(@cOperator,@hash,0,@now,0,NULL,NULL);
      INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo) VALUES(@cOperator,@otherRole,@now,NULL,N'Fixture M02 temporal');
      INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(N'M02 IT Disponible',@suffix,N'Fixture M02 temporal','ACTIVO'); DECLARE @pAvailable INT=SCOPE_IDENTITY();
      INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(N'M02 IT Duplicado',@suffix,N'Fixture M02 temporal','ACTIVO'); DECLARE @pDuplicate INT=SCOPE_IDENTITY();
      INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(N'M02 IT Inactiva',@suffix,N'Fixture M02 temporal','INACTIVO'); DECLARE @pInactive INT=SCOPE_IDENTITY();
      SELECT @cAdmin adminId,@cOperator operatorId,@pAvailable personAvailableId,@pDuplicate personDuplicateId,@pInactive personInactiveId;`);
    ({ personAvailableId, personDuplicateId, personInactiveId } = result.recordset[0]);
    app = await createApplication();
    await app.init();
  }, 30_000);

  afterAll(async () => {
    if (pool) {
      await pool
        .request()
        .input('prefix', sql.VarChar(30), `m02_it_%`)
        .input('suffix', sql.VarChar(20), suffix)
        .query(
          `DELETE FROM aud.registro_auditoria WHERE cuenta_usuario_id IN (SELECT cuenta_usuario_id FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @prefix) OR (tipo_objeto='CuentaUsuario' AND clave_objeto IN (SELECT CONVERT(NVARCHAR(200),cuenta_usuario_id) FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @prefix)); DELETE FROM seg.sesion_usuario WHERE cuenta_usuario_id IN (SELECT cuenta_usuario_id FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @prefix); DELETE FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id IN (SELECT cuenta_usuario_id FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @prefix); DELETE FROM seg.credencial_local WHERE cuenta_usuario_id IN (SELECT cuenta_usuario_id FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @prefix); DELETE FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @prefix; DELETE FROM org.persona WHERE observaciones=N'Fixture M02 temporal' AND apellidos=@suffix;`,
        );
      await pool.close();
    }
    if (app) await app.close();
  });

  it('deniega sin sesión, sin permiso y sin CSRF', async () => {
    await request(app.getHttpServer()).get('/api/v1/cuentas').expect(401);
    const operator = await agentFor(operatorUsername);
    await operator.get('/api/v1/cuentas').expect(403);
    const admin = await agentFor(adminUsername);
    await admin
      .post('/api/v1/cuentas')
      .send({
        personaId: personAvailableId,
        nombreUsuario: `m02_it_no_csrf_${suffix}`,
        rolIds: [1],
      })
      .expect(401);
  }, 30_000);

  it('crea una cuenta temporal y aplica validaciones de persona y usuario', async () => {
    const admin = await agentFor(adminUsername);
    const csrf = await admin.get('/api/v1/auth/csrf').expect(200);
    const roles = await admin.get('/api/v1/cuentas/roles').expect(200);
    const roleId = roles.body.find(
      (role: { estado: string; codigo: string }) =>
        role.estado === 'ACTIVO' && role.codigo !== 'administrador',
    ).rolId;
    createdUsername = `m02_it_user_${suffix}`;
    const created = await admin
      .post('/api/v1/cuentas')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ personaId: personAvailableId, nombreUsuario: createdUsername, rolIds: [roleId] })
      .expect(201);
    createdAccountId = created.body.cuentaId;
    expect(created.body.passwordTemporal).toMatch(/^Rz!/);
    expect(created.body).not.toHaveProperty('hashScrypt');
    const duplicateCsrf = await admin.get('/api/v1/auth/csrf').expect(200);
    await admin
      .post('/api/v1/cuentas')
      .set('X-CSRF-Token', duplicateCsrf.body.csrfToken)
      .send({
        personaId: personAvailableId,
        nombreUsuario: `m02_it_other_${suffix}`,
        rolIds: [roleId],
      })
      .expect(409);
    const inactiveCsrf = await admin.get('/api/v1/auth/csrf').expect(200);
    await admin
      .post('/api/v1/cuentas')
      .set('X-CSRF-Token', inactiveCsrf.body.csrfToken)
      .send({
        personaId: personInactiveId,
        nombreUsuario: `m02_it_inactive_${suffix}`,
        rolIds: [roleId],
      })
      .expect(404);
    const duplicateUserCsrf = await admin.get('/api/v1/auth/csrf').expect(200);
    await admin
      .post('/api/v1/cuentas')
      .set('X-CSRF-Token', duplicateUserCsrf.body.csrfToken)
      .send({ personaId: personDuplicateId, nombreUsuario: createdUsername, rolIds: [roleId] })
      .expect(409);
  }, 30_000);

  it('exige el cambio inicial, expira temporales y limpia el estado al cambiar contraseña', async () => {
    const admin = await agentFor(adminUsername);
    const resetCsrf = await admin.get('/api/v1/auth/csrf').expect(200);
    const reset = await admin
      .post(`/api/v1/cuentas/${createdAccountId}/reset-password`)
      .set('X-CSRF-Token', resetCsrf.body.csrfToken)
      .expect(201);
    const target = await agentFor(createdUsername, reset.body.passwordTemporal);
    const me = await target.get('/api/v1/auth/me').expect(200);
    expect(me.body.debeCambiarPassword).toBe(true);
    const changeCsrf = await target.get('/api/v1/auth/csrf').expect(200);
    await target
      .post('/api/v1/auth/cambio-password')
      .set('X-CSRF-Token', changeCsrf.body.csrfToken)
      .send({ password: `${password}A!` })
      .expect(204);
    const credential = await pool
      .request()
      .input('id', sql.Int, createdAccountId)
      .query(
        `SELECT debe_cambiar_password,fecha_expiracion_temporal,hash_scrypt FROM seg.credencial_local WHERE cuenta_usuario_id=@id;`,
      );
    expect(credential.recordset[0].debe_cambiar_password).toBe(false);
    expect(credential.recordset[0].fecha_expiracion_temporal).toBeNull();
    expect(credential.recordset[0].hash_scrypt).not.toContain(password);
    await pool
      .request()
      .input('id', sql.Int, createdAccountId)
      .query(
        `UPDATE seg.credencial_local SET debe_cambiar_password=1,fecha_cambio=DATEADD(HOUR,-2,SYSUTCDATETIME()),fecha_expiracion_temporal=DATEADD(MINUTE,-1,SYSUTCDATETIME()) WHERE cuenta_usuario_id=@id;`,
      );
    const expired = request.agent(app.getHttpServer());
    const expiredCsrf = await expired.get('/api/v1/auth/csrf').expect(200);
    await expired
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', expiredCsrf.body.csrfToken)
      .send({ nombreUsuario: createdUsername, password: `${password}A!` })
      .expect(401);
  }, 30_000);

  it('actualiza roles con rowversion, audita y reactiva una cuenta', async () => {
    const admin = await agentFor(adminUsername);
    const detail = await admin.get(`/api/v1/cuentas/${createdAccountId}`).expect(200);
    const activeRole = detail.body.rolesDetalle.find(
      (role: { vigenteHasta: string | null }) => role.vigenteHasta === null,
    ).rolId;
    const csrf = await admin.get('/api/v1/auth/csrf').expect(200);
    await admin
      .post(`/api/v1/cuentas/${createdAccountId}/roles`)
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ version: detail.body.version, rolIds: [activeRole], motivo: 'Prueba M02' })
      .expect(201);
    const staleCsrf = await admin.get('/api/v1/auth/csrf').expect(200);
    await admin
      .post(`/api/v1/cuentas/${createdAccountId}/roles`)
      .set('X-CSRF-Token', staleCsrf.body.csrfToken)
      .send({ version: detail.body.version, rolIds: [activeRole] })
      .expect(409);
    const current = await admin.get(`/api/v1/cuentas/${createdAccountId}`).expect(200);
    const deactivateCsrf = await admin.get('/api/v1/auth/csrf').expect(200);
    await admin
      .post(`/api/v1/cuentas/${createdAccountId}/desactivacion`)
      .set('X-CSRF-Token', deactivateCsrf.body.csrfToken)
      .send({ version: current.body.version, motivo: 'Prueba M02' })
      .expect(204);
    const deactivated = await admin.get(`/api/v1/cuentas/${createdAccountId}`).expect(200);
    const activateCsrf = await admin.get('/api/v1/auth/csrf').expect(200);
    await admin
      .post(`/api/v1/cuentas/${createdAccountId}/activacion`)
      .set('X-CSRF-Token', activateCsrf.body.csrfToken)
      .send({ version: deactivated.body.version })
      .expect(204);
    const history = await admin.get(`/api/v1/cuentas/${createdAccountId}/historial`).expect(200);
    expect(history.body.map((event: { accion: string }) => event.accion)).toEqual(
      expect.arrayContaining([
        'CREAR_CUENTA',
        'RESET_PASSWORD_ADMIN',
        'ACTUALIZAR_ROLES_CUENTA',
        'DESACTIVAR_CUENTA',
        'REACTIVAR_CUENTA',
      ]),
    );
  }, 30_000);
});
