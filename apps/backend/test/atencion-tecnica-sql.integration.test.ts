import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { AtencionTecnicaService } from '../src/modules/atencion-tecnica/application/atencion-tecnica.service';

const integration = process.env.M05_SQL_INTEGRATION === 'true' ? describe : describe.skip;

function config(): sql.config {
  return {
    server: process.env.MIGRATION_SQL_SERVER!,
    port: Number(process.env.MIGRATION_SQL_PORT ?? 1433),
    database: process.env.MIGRATION_SQL_DATABASE!,
    user: process.env.MIGRATION_SQL_USER!,
    password: process.env.MIGRATION_SQL_PASSWORD!,
    options: {
      encrypt: process.env.MIGRATION_SQL_ENCRYPT !== 'false',
      trustServerCertificate: process.env.MIGRATION_SQL_TRUST_SERVER_CERTIFICATE === 'true',
      useUTC: true,
    },
  };
}

integration('M05 Atención Técnica con SQL Server', () => {
  const tag = `M05_IT_${randomBytes(6).toString('hex').toUpperCase()}`;
  let app: INestApplication, pool: sql.ConnectionPool, service: AtencionTecnicaService;
  let cuentaId: number,
    personId: number,
    bienAId: number,
    incidenciaAId: number,
    incidenciaBId: number;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_INTEGRATION_TEST');
    expect(process.env.M05_SQL_ISOLATION_APPROVED).toBe('true');
    pool = await new sql.ConnectionPool(config()).connect();
    const fixture = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(NULL,@tag+N' Unidad','PRUEBA',NULL,'ACTIVA',NULL); DECLARE @u INT=SCOPE_IDENTITY();
      INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(@tag,N' Persona',NULL,'ACTIVO'); DECLARE @p INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion) VALUES(@p,@tag,'ACTIVA',SYSUTCDATETIME(),N'Fixture M05',SYSUTCDATETIME()); DECLARE @cuenta INT=SCOPE_IDENTITY();
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,descripcion,estado) VALUES(@tag,@tag+N' Tipo',NULL,'ACTIVO'); DECLARE @t INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial) VALUES(@t,@tag+N' Bien A','OPERATIVO','BUENO','ACTIVO'),(@t,@tag+N' Bien B','OPERATIVO','BUENO','ACTIVO');
      DECLARE @a INT=(SELECT bien_tecnologico_id FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' Bien A'),@b INT=(SELECT bien_tecnologico_id FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' Bien B');
      INSERT sop.solicitud_soporte(asunto,descripcion,unidad_solicitante_id) VALUES(@tag,N'Prueba M05',@u); DECLARE @s INT=SCOPE_IDENTITY();
      INSERT sop.clasificacion_incidencia(codigo,nombre,estado) VALUES(@tag,@tag+N' Clase','ACTIVO'); DECLARE @c INT=SCOPE_IDENTITY();
      INSERT sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,bien_tecnologico_id,problema,impacto,severidad) VALUES(@tag+'A',@s,@c,@a,N'Problema','BAJO','BAJA'),(@tag+'B',@s,@c,@b,N'Problema','BAJO','BAJA');
      SELECT @cuenta cuentaId,@p personId,@a bienAId,@b bienBId,(SELECT incidencia_id FROM sop.incidencia WHERE codigo=@tag+'A') incidenciaAId,(SELECT incidencia_id FROM sop.incidencia WHERE codigo=@tag+'B') incidenciaBId;
    `);
    ({ cuentaId, personId, bienAId, incidenciaAId, incidenciaBId } = fixture.recordset[0]);
    app = await createApplication();
    await app.init();
    service = app.get(AtencionTecnicaService);
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), `${tag}%`).query(`
      DELETE FROM tec.mantenimiento WHERE atencion_tecnica_id IN (SELECT atencion_tecnica_id FROM tec.atencion_tecnica WHERE elaborado_por_persona_id IN (SELECT persona_id FROM org.persona WHERE nombres LIKE @tag));
      DELETE FROM tec.evaluacion_tecnica WHERE atencion_tecnica_id IN (SELECT atencion_tecnica_id FROM tec.atencion_tecnica WHERE elaborado_por_persona_id IN (SELECT persona_id FROM org.persona WHERE nombres LIKE @tag));
      DELETE FROM tec.atencion_tecnica WHERE elaborado_por_persona_id IN (SELECT persona_id FROM org.persona WHERE nombres LIKE @tag);
      DELETE FROM aud.registro_auditoria WHERE cuenta_usuario_id IN (SELECT cuenta_usuario_id FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @tag);
      DELETE FROM sop.incidencia WHERE codigo LIKE @tag; DELETE FROM sop.solicitud_soporte WHERE asunto LIKE @tag; DELETE FROM sop.clasificacion_incidencia WHERE codigo LIKE @tag;
      DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag; DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag; DELETE FROM seg.cuenta_usuario WHERE nombre_usuario LIKE @tag; DELETE FROM org.persona WHERE nombres LIKE @tag; DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag;
    `);
    await pool.close();
  }, 60_000);

  it('rechaza Bien–Incidencia incoherente sin persistir y detecta rowversion obsoleta', async () => {
    await expect(
      service.crear(cuentaId, personId, {
        bienId: bienAId,
        incidenciaId: incidenciaBId,
        subtipo: 'MANTENIMIENTO',
      }),
    ).rejects.toMatchObject({ code: 'CONTEXTO_INCOHERENTE' });
    const none = await pool
      .request()
      .input('p', sql.Int, personId)
      .query(
        'SELECT COUNT(*) cantidad FROM tec.atencion_tecnica WHERE elaborado_por_persona_id=@p;',
      );
    expect(none.recordset[0].cantidad).toBe(0);
    const created = (await service.crear(cuentaId, personId, {
      bienId: bienAId,
      incidenciaId: incidenciaAId,
      subtipo: 'MANTENIMIENTO',
    })) as { atencionTecnicaId: number; version: string };
    await pool
      .request()
      .input('id', sql.Int, created.atencionTecnicaId)
      .query('UPDATE tec.atencion_tecnica SET estado=estado WHERE atencion_tecnica_id=@id;');
    await expect(
      service.guardarMantenimiento(personId, created.atencionTecnicaId, {
        version: created.version,
        tipo: 'CORRECTIVO',
        diagnostico: 'D',
        trabajoRealizado: 'T',
        resultadoTecnico: 'R',
      }),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICTO' });
  }, 60_000);
});
