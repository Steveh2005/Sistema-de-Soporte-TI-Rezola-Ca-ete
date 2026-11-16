import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import type {
  BootstrapAdministradorInput,
  CredencialCuenta,
  NuevaSesion,
  RolSesion,
  SesionActual,
} from '../domain/seguridad.models';
import { normalizarNombrePersona } from '../domain/normalizar-nombre-persona';

interface LoginRow {
  cuentaId: number;
  personaId: number;
  nombreUsuario: string;
  estadoCuenta: CredencialCuenta['estadoCuenta'];
  estadoPersona: CredencialCuenta['estadoPersona'];
  nombres: string;
  apellidos: string;
  hashScrypt: string;
  debeCambiarPassword: boolean;
  bloqueadoHasta: Date | null;
  fechaExpiracionTemporal: Date | null;
}

interface SessionRow extends LoginRow {
  sesionId: string;
  ultimaActividad: Date;
  expiracionAbsoluta: Date;
}

@Injectable()
export class SeguridadRepository {
  constructor(private readonly database: DatabaseService) {}

  async findCredential(username: string): Promise<CredencialCuenta | null> {
    const rows = await this.database.query<LoginRow>(
      `SELECT
         c.cuenta_usuario_id AS cuentaId,
         p.persona_id AS personaId,
         c.nombre_usuario AS nombreUsuario,
         c.estado AS estadoCuenta,
         p.estado AS estadoPersona,
         p.nombres,
         p.apellidos,
         cr.hash_scrypt AS hashScrypt,
         cr.debe_cambiar_password AS debeCambiarPassword,
         cr.bloqueado_hasta AS bloqueadoHasta,
         cr.fecha_expiracion_temporal AS fechaExpiracionTemporal
       FROM seg.cuenta_usuario c
       INNER JOIN org.persona p ON p.persona_id = c.persona_id
       INNER JOIN seg.credencial_local cr ON cr.cuenta_usuario_id = c.cuenta_usuario_id
       WHERE c.nombre_usuario = @0;`,
      [username],
    );
    return rows[0] ?? null;
  }

  async rejectLogin(cuentaId: number, incrementFailure: boolean): Promise<void> {
    await this.database.transaction(async (runner) => {
      if (incrementFailure) {
        await runner.query(
          `DECLARE @ahora DATETIME2(0) = SYSUTCDATETIME();
           DECLARE @fallos INT;
           SELECT @fallos = CASE
             WHEN bloqueado_hasta IS NOT NULL AND bloqueado_hasta <= @ahora THEN 1
             ELSE fallos_consecutivos + 1
           END
           FROM seg.credencial_local WITH (UPDLOCK, HOLDLOCK)
           WHERE cuenta_usuario_id = @0;

           UPDATE seg.credencial_local
           SET fallos_consecutivos = @fallos,
               ultimo_fallo = @ahora,
               bloqueado_hasta = CASE WHEN @fallos >= 5 THEN DATEADD(MINUTE, 15, @ahora) ELSE NULL END
           WHERE cuenta_usuario_id = @0;`,
          [cuentaId],
        );
      }
      await this.insertAudit(runner, cuentaId, 'LOGIN_RECHAZADO', 'RECHAZADO');
    });
  }

  async createSession(
    cuentaId: number,
    session: NuevaSesion,
    userAgent: string | null,
  ): Promise<void> {
    await this.database.transaction(async (runner) => {
      const valid = (await runner.query(
        `SELECT c.cuenta_usuario_id
         FROM seg.cuenta_usuario c WITH (UPDLOCK, HOLDLOCK)
         INNER JOIN org.persona p ON p.persona_id = c.persona_id
         WHERE c.cuenta_usuario_id = @0 AND c.estado = 'ACTIVA' AND p.estado = 'ACTIVO';`,
        [cuentaId],
      )) as Array<{ cuenta_usuario_id: number }>;
      if (valid.length !== 1) throw new Error('AUTH_REJECTED');

      await runner.query(
        `UPDATE seg.credencial_local
         SET fallos_consecutivos = 0, ultimo_fallo = NULL, bloqueado_hasta = NULL
         WHERE cuenta_usuario_id = @0;

         DECLARE @ahora DATETIME2(0) = SYSUTCDATETIME();
         INSERT INTO seg.sesion_usuario
         (
           cuenta_usuario_id, token_hash, fecha_creacion, ultima_actividad,
           expiracion_absoluta, fecha_revocacion, motivo_revocacion, user_agent
         )
         VALUES (@0, @1, @ahora, @ahora, @2, NULL, NULL, @3);`,
        [cuentaId, session.tokenHash, session.expiracionAbsoluta, userAgent],
      );
      await this.insertAudit(runner, cuentaId, 'LOGIN_EXITOSO', 'EXITO');
    });
  }

  async findSession(tokenHash: Buffer): Promise<SessionRow | null> {
    const rows = await this.database.query<SessionRow>(
      `SELECT
         s.sesion_usuario_id AS sesionId,
         s.ultima_actividad AS ultimaActividad,
         s.expiracion_absoluta AS expiracionAbsoluta,
         c.cuenta_usuario_id AS cuentaId,
         p.persona_id AS personaId,
         c.nombre_usuario AS nombreUsuario,
         c.estado AS estadoCuenta,
         p.estado AS estadoPersona,
         p.nombres,
         p.apellidos,
         cr.hash_scrypt AS hashScrypt,
         cr.debe_cambiar_password AS debeCambiarPassword,
         cr.bloqueado_hasta AS bloqueadoHasta,
         cr.fecha_expiracion_temporal AS fechaExpiracionTemporal
       FROM seg.sesion_usuario s
       INNER JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id = s.cuenta_usuario_id
       INNER JOIN org.persona p ON p.persona_id = c.persona_id
       INNER JOIN seg.credencial_local cr ON cr.cuenta_usuario_id = c.cuenta_usuario_id
       WHERE s.token_hash = @0 AND s.fecha_revocacion IS NULL;`,
      [tokenHash],
    );
    return rows[0] ?? null;
  }

  async currentSession(tokenHash: Buffer, now = new Date()): Promise<SesionActual | null> {
    const session = await this.findSession(tokenHash);
    if (!session) return null;
    const inactiveAt = new Date(session.ultimaActividad.getTime() + 30 * 60 * 1000);
    if (
      session.estadoCuenta !== 'ACTIVA' ||
      session.estadoPersona !== 'ACTIVO' ||
      session.expiracionAbsoluta <= now ||
      inactiveAt <= now
    ) {
      return null;
    }

    if (now.getTime() - session.ultimaActividad.getTime() >= 5 * 60 * 1000) {
      await this.database.query(
        `UPDATE seg.sesion_usuario
         SET ultima_actividad = @1
         WHERE sesion_usuario_id = @0 AND fecha_revocacion IS NULL;`,
        [session.sesionId, now],
      );
    }

    const roles = await this.database.query<RolSesion>(
      `SELECT DISTINCT r.codigo, r.nombre
       FROM seg.asignacion_rol_cuenta a
       INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = a.rol_sistema_id
       WHERE a.cuenta_usuario_id = @0
         AND r.estado = 'ACTIVO'
         AND a.vigente_desde <= SYSUTCDATETIME()
         AND (a.vigente_hasta IS NULL OR a.vigente_hasta > SYSUTCDATETIME())
       ORDER BY r.codigo;`,
      [session.cuentaId],
    );
    const permissionRows = await this.database.query<{ codigo: string }>(
      `SELECT DISTINCT p.codigo
       FROM seg.asignacion_rol_cuenta a
       INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = a.rol_sistema_id
       INNER JOIN seg.rol_permiso rp ON rp.rol_sistema_id = r.rol_sistema_id
       INNER JOIN seg.permiso p ON p.permiso_id = rp.permiso_id
       WHERE a.cuenta_usuario_id = @0
         AND r.estado = 'ACTIVO'
         AND p.estado = 'ACTIVO'
         AND a.vigente_desde <= SYSUTCDATETIME()
         AND (a.vigente_hasta IS NULL OR a.vigente_hasta > SYSUTCDATETIME())
       ORDER BY p.codigo;`,
      [session.cuentaId],
    );

    return {
      cuentaId: session.cuentaId,
      nombreUsuario: session.nombreUsuario,
      persona: {
        personaId: session.personaId,
        nombres: session.nombres,
        apellidos: session.apellidos,
      },
      roles,
      permisos: permissionRows.map(({ codigo }) => codigo),
      debeCambiarPassword: Boolean(session.debeCambiarPassword),
    };
  }

  async revokeSession(tokenHash: Buffer): Promise<void> {
    await this.database.transaction(async (runner) => {
      const rows = (await runner.query(
        `SELECT cuenta_usuario_id AS cuentaId
         FROM seg.sesion_usuario WITH (UPDLOCK, HOLDLOCK)
         WHERE token_hash = @0 AND fecha_revocacion IS NULL;`,
        [tokenHash],
      )) as Array<{ cuentaId: number }>;
      if (rows[0]) {
        await runner.query(
          `UPDATE seg.sesion_usuario
           SET fecha_revocacion = SYSUTCDATETIME(), motivo_revocacion = N'LOGOUT'
           WHERE token_hash = @0 AND fecha_revocacion IS NULL;`,
          [tokenHash],
        );
        await this.insertAudit(runner, rows[0].cuentaId, 'LOGOUT', 'EXITO');
      }
    });
  }

  async bootstrapAdministrator(
    input: BootstrapAdministradorInput,
  ): Promise<'CREATED' | 'ALREADY_BOOTSTRAPPED'> {
    return this.database.transaction(async (runner) => {
      await runner.query(
        `DECLARE @result INT;
         EXEC @result = sys.sp_getapplock
           @Resource = N'REZOLA_BOOTSTRAP_ADMINISTRADOR',
           @LockMode = 'Exclusive',
           @LockOwner = 'Transaction',
           @LockTimeout = 30000;
         IF @result < 0 THROW 51000, 'No se pudo obtener el lock de bootstrap.', 1;`,
      );

      const existing = (await runner.query(
        `SELECT c.cuenta_usuario_id AS cuentaId, c.persona_id AS personaId,
                cr.cuenta_usuario_id AS credencialId,
                a.asignacion_rol_cuenta_id AS asignacionId
         FROM seg.cuenta_usuario c
         LEFT JOIN seg.credencial_local cr ON cr.cuenta_usuario_id = c.cuenta_usuario_id
         LEFT JOIN
         (
           SELECT a.cuenta_usuario_id, a.asignacion_rol_cuenta_id
           FROM seg.asignacion_rol_cuenta a
           INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = a.rol_sistema_id
           WHERE a.vigente_hasta IS NULL AND r.codigo = 'administrador'
         ) a ON a.cuenta_usuario_id = c.cuenta_usuario_id
         WHERE c.nombre_usuario = @0;`,
        [input.nombreUsuario],
      )) as Array<{
        cuentaId: number;
        personaId: number;
        credencialId: number | null;
        asignacionId: number | null;
      }>;
      if (existing[0]) {
        const requestedPersonaId =
          input.persona.tipo === 'existente' ? input.persona.personaId : null;
        if (
          existing[0].credencialId !== null &&
          existing[0].asignacionId !== null &&
          (requestedPersonaId === null || requestedPersonaId === existing[0].personaId)
        ) {
          return 'ALREADY_BOOTSTRAPPED';
        }
        throw new Error('BOOTSTRAP_CONFLICT');
      }

      let personaId: number;
      if (input.persona.tipo === 'existente') {
        const personas = (await runner.query(
          `SELECT persona_id AS personaId FROM org.persona WITH (UPDLOCK, HOLDLOCK)
           WHERE persona_id = @0 AND estado = 'ACTIVO';`,
          [input.persona.personaId],
        )) as Array<{ personaId: number }>;
        if (!personas[0]) throw new Error('PERSONA_NOT_FOUND_OR_INACTIVE');
        personaId = personas[0].personaId;
      } else {
        const inserted = (await runner.query(
          `INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
           OUTPUT INSERTED.persona_id AS personaId
           VALUES (@0, @1, @2, 'ACTIVO');`,
          [
            normalizarNombrePersona(input.persona.nombres),
            normalizarNombrePersona(input.persona.apellidos),
            input.persona.observaciones ?? null,
          ],
        )) as Array<{ personaId: number }>;
        personaId = inserted[0]!.personaId;
      }

      const roleRows = (await runner.query(
        `SELECT rol_sistema_id AS rolId FROM seg.rol_sistema WITH (UPDLOCK, HOLDLOCK)
         WHERE codigo = 'administrador' AND estado = 'ACTIVO';`,
      )) as Array<{ rolId: number }>;
      if (!roleRows[0]) throw new Error('ADMIN_ROLE_NOT_AVAILABLE');

      const accountRows = (await runner.query(
        `DECLARE @ahora DATETIME2(0) = SYSUTCDATETIME();
         INSERT INTO seg.cuenta_usuario
           (persona_id, nombre_usuario, estado, estado_desde, motivo_estado, fecha_creacion)
         OUTPUT INSERTED.cuenta_usuario_id AS cuentaId
         VALUES (@0, @1, 'ACTIVA', @ahora, NULL, @ahora);`,
        [personaId, input.nombreUsuario],
      )) as Array<{ cuentaId: number }>;
      const cuentaId = accountRows[0]!.cuentaId;

      await runner.query(
        `DECLARE @ahora DATETIME2(0) = SYSUTCDATETIME();
         INSERT INTO seg.credencial_local
           (cuenta_usuario_id, hash_scrypt, debe_cambiar_password, fecha_cambio,
            fallos_consecutivos, ultimo_fallo, bloqueado_hasta)
         VALUES (@0, @1, 0, @ahora, 0, NULL, NULL);
         INSERT INTO seg.asignacion_rol_cuenta
           (cuenta_usuario_id, rol_sistema_id, vigente_desde, vigente_hasta, motivo)
         VALUES (@0, @2, @ahora, NULL, N'Bootstrap inicial controlado');`,
        [cuentaId, input.hashScrypt, roleRows[0].rolId],
      );
      await this.insertSystemAudit(runner, 'CREAR_CUENTA', 'CuentaUsuario', String(cuentaId));
      await this.insertSystemAudit(runner, 'ASIGNAR_ROL', 'CuentaUsuario', String(cuentaId));
      return 'CREATED';
    });
  }

  private async insertAudit(
    runner: QueryRunner,
    cuentaId: number,
    action: string,
    result: 'EXITO' | 'RECHAZADO',
  ): Promise<void> {
    await runner.query(
      `INSERT INTO aud.registro_auditoria
       (fecha_evento, tipo_actor, cuenta_usuario_id, categoria, accion, tipo_objeto,
        clave_objeto, resultado, detalle, valores_anteriores, valores_nuevos,
        contexto_tecnico, operacion_id)
       VALUES
       (SYSUTCDATETIME(), 'CUENTA_USUARIO', @0, 'SEGURIDAD', @1, 'CuentaUsuario',
        CONVERT(NVARCHAR(200), @0), @2, NULL, NULL, NULL, NULL, NULL);`,
      [cuentaId, action, result],
    );
  }

  private async insertSystemAudit(
    runner: QueryRunner,
    action: string,
    objectType: string,
    objectKey: string,
  ): Promise<void> {
    await runner.query(
      `INSERT INTO aud.registro_auditoria
       (fecha_evento, tipo_actor, cuenta_usuario_id, categoria, accion, tipo_objeto,
        clave_objeto, resultado, detalle, valores_anteriores, valores_nuevos,
        contexto_tecnico, operacion_id)
       VALUES
       (SYSUTCDATETIME(), 'SISTEMA', NULL, 'SEGURIDAD', @0, @1, @2,
        'EXITO', NULL, NULL, NULL, NULL, NULL);`,
      [action, objectType, objectKey],
    );
  }
}
