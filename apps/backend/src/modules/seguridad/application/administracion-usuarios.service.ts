/* eslint-disable @typescript-eslint/no-explicit-any -- Runner transaccional de TypeORM no preserva el tipo de filas SQL. */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import type { Environment } from '../../../config/environment';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { decodeVersion, encodeVersion } from '../domain/seguridad.values';
import { ScryptPasswordHasher } from '../infrastructure/scrypt-password-hasher';
import type { CrearUsuarioConPersonaDto } from '../presentation/administracion-usuarios.dtos';

type Runner = { query(sql: string, parameters?: unknown[]): Promise<any> };

@Injectable()
export class AdministracionUsuariosService {
  constructor(
    private readonly database: DatabaseService,
    private readonly hasher: ScryptPasswordHasher,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  async listar(page: number, pageSize: number, search?: string) {
    const actualPage = Math.max(1, page || 1),
      actualSize = [10, 25, 50, 100].includes(pageSize) ? pageSize : 25;
    const term = search?.trim() ? `%${search.trim()}%` : null;
    const rows = await this.database.query<Record<string, unknown>>(
      `SELECT c.cuenta_usuario_id cuentaId,c.nombre_usuario nombreUsuario,c.estado,p.persona_id personaId,p.nombres,p.apellidos,c.row_version rowVersion,STUFF((SELECT ', ' + r.nombre FROM seg.asignacion_rol_cuenta a JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id WHERE a.cuenta_usuario_id=c.cuenta_usuario_id AND a.vigente_hasta IS NULL FOR XML PATH('')),1,2,'') roles FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE (@0 IS NULL OR c.nombre_usuario LIKE @0 OR p.nombres LIKE @0 OR p.apellidos LIKE @0) ORDER BY c.nombre_usuario OFFSET @1 ROWS FETCH NEXT @2 ROWS ONLY;`,
      [term, (actualPage - 1) * actualSize, actualSize],
    );
    const total = await this.database.query<{ total: number }>(
      `SELECT COUNT(*) total FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE (@0 IS NULL OR c.nombre_usuario LIKE @0 OR p.nombres LIKE @0 OR p.apellidos LIKE @0);`,
      [term],
    );
    return {
      items: rows.map((row) => this.mapAccount(row)),
      pagination: {
        page: actualPage,
        pageSize: actualSize,
        totalItems: total[0]?.total ?? 0,
        totalPages: Math.ceil((total[0]?.total ?? 0) / actualSize),
      },
    };
  }

  async detalle(cuentaId: number) {
    const row = await this.accountRow(this.database, cuentaId);
    if (!row) throw new NotFoundException('Cuenta no encontrada.');
    const rolesDetalle = await this.database.query(
      `SELECT a.asignacion_rol_cuenta_id asignacionRolCuentaId,r.rol_sistema_id rolId,r.codigo,r.nombre,a.vigente_desde vigenteDesde,a.vigente_hasta vigenteHasta,a.motivo FROM seg.asignacion_rol_cuenta a JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id WHERE a.cuenta_usuario_id=@0 ORDER BY a.vigente_hasta ASC,a.vigente_desde DESC;`,
      [cuentaId],
    );
    return { ...this.mapAccount(row), rolesDetalle };
  }

  async personasDisponibles(page: number, pageSize: number, search?: string) {
    const actualPage = Math.max(1, page || 1),
      actualSize = [10, 25, 50, 100].includes(pageSize) ? pageSize : 25;
    const term = search?.trim() ? `%${search.trim()}%` : null;
    const rows = await this.database.query(
      `SELECT p.persona_id personaId,p.nombres,p.apellidos FROM org.persona p LEFT JOIN seg.cuenta_usuario c ON c.persona_id=p.persona_id WHERE p.estado='ACTIVO' AND c.cuenta_usuario_id IS NULL AND (@0 IS NULL OR p.nombres LIKE @0 OR p.apellidos LIKE @0) ORDER BY p.apellidos,p.nombres OFFSET @1 ROWS FETCH NEXT @2 ROWS ONLY;`,
      [term, (actualPage - 1) * actualSize, actualSize],
    );
    const total = await this.database.query<{ total: number }>(
      `SELECT COUNT(*) total FROM org.persona p LEFT JOIN seg.cuenta_usuario c ON c.persona_id=p.persona_id WHERE p.estado='ACTIVO' AND c.cuenta_usuario_id IS NULL AND (@0 IS NULL OR p.nombres LIKE @0 OR p.apellidos LIKE @0);`,
      [term],
    );
    return {
      items: rows,
      pagination: {
        page: actualPage,
        pageSize: actualSize,
        totalItems: total[0]?.total ?? 0,
        totalPages: Math.ceil((total[0]?.total ?? 0) / actualSize),
      },
    };
  }

  roles() {
    return this.database.query(
      `SELECT r.rol_sistema_id rolId,r.codigo,r.nombre,r.descripcion,r.estado,COUNT(rp.permiso_id) permisosConfigurados FROM seg.rol_sistema r LEFT JOIN seg.rol_permiso rp ON rp.rol_sistema_id=r.rol_sistema_id WHERE r.estado='ACTIVO' GROUP BY r.rol_sistema_id,r.codigo,r.nombre,r.descripcion,r.estado ORDER BY r.nombre;`,
    );
  }
  async historial(cuentaId: number) {
    await this.detalle(cuentaId);
    return this.database.query(
      `SELECT a.fecha_evento fechaEvento,a.accion,a.resultado,actor.nombre_usuario actorNombreUsuario,actorPersona.nombres actorNombres,actorPersona.apellidos actorApellidos FROM aud.registro_auditoria a LEFT JOIN seg.cuenta_usuario actor ON actor.cuenta_usuario_id=a.cuenta_usuario_id LEFT JOIN org.persona actorPersona ON actorPersona.persona_id=actor.persona_id WHERE a.tipo_objeto='CuentaUsuario' AND a.clave_objeto=CONVERT(NVARCHAR(200),@0) ORDER BY a.fecha_evento DESC,a.registro_auditoria_id DESC;`,
      [cuentaId],
    );
  }

  async crear(actorId: number, personaId: number, rawUsername: string, rolIds: number[]) {
    const username = rawUsername.trim().toLowerCase();
    if (!username || !rolIds.length) throw new BadRequestException('Debe asignar al menos un rol.');
    const temporary = `Rz!${randomBytes(18).toString('base64url')}`,
      hash = await this.hasher.hash(temporary),
      expiry = new Date(
        Date.now() + this.config.get('TEMP_PASSWORD_EXPIRATION_HOURS', { infer: true }) * 3600000,
      );
    return this.database.transaction(async (runner) => {
      if (
        !(
          await runner.query(
            `SELECT persona_id FROM org.persona WITH (UPDLOCK,HOLDLOCK) WHERE persona_id=@0 AND estado='ACTIVO';`,
            [personaId],
          )
        )[0]
      )
        throw new NotFoundException('Persona activa no encontrada.');
      if (
        (
          await runner.query(
            `SELECT 1 x FROM seg.cuenta_usuario WITH (UPDLOCK,HOLDLOCK) WHERE persona_id=@0;`,
            [personaId],
          )
        )[0]
      )
        throw new ConflictException('La persona seleccionada ya tiene una cuenta de usuario.');
      if (
        (
          await runner.query(
            `SELECT 1 x FROM seg.cuenta_usuario WITH (UPDLOCK,HOLDLOCK) WHERE nombre_usuario=@0;`,
            [username],
          )
        )[0]
      )
        throw new ConflictException('El nombre de usuario ya está registrado.');
      await this.validateRoles(runner, rolIds);
      const inserted = await runner.query(
        `DECLARE @now DATETIME2(0)=SYSUTCDATETIME(); INSERT INTO seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion) OUTPUT INSERTED.cuenta_usuario_id cuentaId VALUES(@0,@1,'ACTIVA',@now,NULL,@now);`,
        [personaId, username],
      );
      const cuentaId = inserted[0]!.cuentaId;
      await runner.query(
        `INSERT INTO seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fecha_expiracion_temporal,fallos_consecutivos,ultimo_fallo,bloqueado_hasta) VALUES(@0,@1,1,SYSUTCDATETIME(),@2,0,NULL,NULL);`,
        [cuentaId, hash, expiry],
      );
      for (const rolId of new Set(rolIds))
        await runner.query(
          `INSERT INTO seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo) VALUES(@0,@1,SYSUTCDATETIME(),NULL,N'Asignación inicial');`,
          [cuentaId, rolId],
        );
      await this.audit(runner, actorId, 'CREAR_CUENTA', cuentaId);
      return { cuentaId, passwordTemporal: temporary, fechaExpiracionTemporal: expiry };
    });
  }

  async crearConPersona(actorId: number, input: CrearUsuarioConPersonaDto) {
    const username = input.nombreUsuario.trim().toLowerCase();
    const temporary = `Rz!${randomBytes(18).toString('base64url')}`;
    const hash = await this.hasher.hash(temporary);
    const expiry = new Date(
      Date.now() + this.config.get('TEMP_PASSWORD_EXPIRATION_HOURS', { infer: true }) * 3600000,
    );
    return this.database.transaction(async (runner) => {
      if ((await runner.query(`SELECT 1 FROM seg.cuenta_usuario WITH (UPDLOCK,HOLDLOCK) WHERE nombre_usuario=@0`, [username]))[0])
        throw new ConflictException('El nombre de usuario ya está registrado.');
      if ((await runner.query(`SELECT 1 FROM org.persona WITH (UPDLOCK,HOLDLOCK) WHERE dni=@0 AND estado='ACTIVO'`, [input.dni]))[0])
        throw new ConflictException('Ya existe una persona activa con ese DNI.');
      await this.validateRoles(runner, input.rolIds);
      const personRows = await runner.query(
        `INSERT org.persona(nombres,apellidos,apellido_paterno,apellido_materno,dni,fecha_nacimiento,correo_electronico,numero_telefonico,regimen_laboral,estado) OUTPUT inserted.persona_id personaId VALUES(@0,@1,@2,@3,@4,@5,@6,@7,@8,'ACTIVO')`,
        [input.nombres.trim(), `${input.apellidoPaterno.trim()} ${input.apellidoMaterno.trim()}`.trim(), input.apellidoPaterno.trim(), input.apellidoMaterno.trim(), input.dni.trim(), input.fechaNacimiento, input.correoElectronico.trim(), input.numeroTelefonico.trim(), input.regimenLaboral],
      );
      const personaId = Number(personRows[0]!.personaId);
      const accountRows = await runner.query(
        `DECLARE @now DATETIME2(0)=SYSUTCDATETIME(); INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) OUTPUT inserted.cuenta_usuario_id cuentaId VALUES(@0,@1,'ACTIVA',@now,@now);`,
        [personaId, username],
      );
      const cuentaId = Number(accountRows[0]!.cuentaId);
      await runner.query(`INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fecha_expiracion_temporal,fallos_consecutivos) VALUES(@0,@1,1,SYSUTCDATETIME(),@2,0)`, [cuentaId, hash, expiry]);
      for (const roleId of new Set(input.rolIds))
        await runner.query(`INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,motivo) VALUES(@0,@1,SYSUTCDATETIME(),N'Creación conjunta de usuario y persona')`, [cuentaId, roleId]);
      await this.audit(runner, actorId, 'CREAR_CUENTA_CON_PERSONA', cuentaId);
      return { cuentaId, personaId, passwordTemporal: temporary, fechaExpiracionTemporal: expiry };
    });
  }

  async actualizarRoles(
    actorId: number,
    cuentaId: number,
    version: string,
    rolIds: number[],
    motivo?: string,
  ) {
    if (!rolIds.length) throw new BadRequestException('Debe mantener al menos un rol vigente.');
    return this.database.transaction(async (runner) => {
      const account = await this.accountRow(runner, cuentaId, true);
      if (!account) throw new NotFoundException('Cuenta no encontrada.');
      if (!Buffer.from(account.rowVersion as Uint8Array).equals(decodeVersion(version)))
        throw new ConflictException(
          'La cuenta fue modificada por otro usuario. Actualice el detalle antes de guardar.',
        );
      const desired = [...new Set(rolIds)];
      await this.validateRoles(runner, desired);
      const current = (await runner.query(
        `SELECT r.rol_sistema_id rolId,r.codigo FROM seg.asignacion_rol_cuenta a WITH(UPDLOCK,HOLDLOCK) JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id WHERE a.cuenta_usuario_id=@0 AND a.vigente_hasta IS NULL;`,
        [cuentaId],
      )) as Array<{ rolId: number; codigo: string }>;
      if (
        current.some((r) => r.codigo === 'administrador') &&
        !current.some((r) => r.codigo === 'administrador' && desired.includes(r.rolId))
      )
        await this.assertCanRemoveAdmin(runner, cuentaId);
      for (const role of current.filter((r) => !desired.includes(r.rolId)))
        await runner.query(
          `UPDATE seg.asignacion_rol_cuenta SET vigente_hasta=SYSUTCDATETIME(),motivo=COALESCE(@2,motivo) WHERE cuenta_usuario_id=@0 AND rol_sistema_id=@1 AND vigente_hasta IS NULL;`,
          [cuentaId, role.rolId, motivo ?? null],
        );
      for (const rolId of desired.filter((id) => !current.some((r) => r.rolId === id)))
        await runner.query(
          `INSERT INTO seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo) VALUES(@0,@1,SYSUTCDATETIME(),NULL,@2);`,
          [cuentaId, rolId, motivo ?? null],
        );
      if (
        !(
          await runner.query(
            `UPDATE seg.cuenta_usuario SET estado_desde=estado_desde OUTPUT INSERTED.row_version rowVersion WHERE cuenta_usuario_id=@0 AND row_version=@1;`,
            [cuentaId, decodeVersion(version)],
          )
        )[0]
      )
        throw new ConflictException('La cuenta fue modificada por otro usuario.');
      await this.audit(runner, actorId, 'ACTUALIZAR_ROLES_CUENTA', cuentaId);
      return { cuentaId };
    });
  }

  async desactivar(actorId: number, cuentaId: number, version: string, motivo?: string) {
    return this.database.transaction(async (runner) => {
      await this.assertCanRemoveAdmin(runner, cuentaId);
      if (
        !(
          await runner.query(
            `UPDATE seg.cuenta_usuario SET estado='DESACTIVADA',estado_desde=SYSUTCDATETIME(),motivo_estado=@2 OUTPUT INSERTED.row_version rowVersion WHERE cuenta_usuario_id=@0 AND estado<>'DESACTIVADA' AND row_version=@1;`,
            [cuentaId, decodeVersion(version), motivo ?? null],
          )
        )[0]
      )
        throw new ConflictException(
          'La cuenta ya fue modificada o desactivada. Actualice el detalle.',
        );
      const persona = (
        (await runner.query(
          `SELECT persona_id personaId FROM seg.cuenta_usuario WHERE cuenta_usuario_id=@0;`,
          [cuentaId],
        )) as Array<{ personaId: number }>
      )[0];
      if (persona) {
        const asignaciones = (await runner.query(
          `SELECT horario_mensual_persona_id horarioMensualPersonaId FROM cfg.horario_mensual_persona WHERE persona_id=@0;`,
          [persona.personaId],
        )) as Array<{ horarioMensualPersonaId: number }>;
        for (const asignacion of asignaciones) {
          await runner.query(
            `DELETE FROM cfg.horario_turno_persona WHERE horario_mensual_persona_id=@0;`,
            [asignacion.horarioMensualPersonaId],
          );
        }
        await runner.query(
          `DELETE FROM cfg.horario_mensual_persona WHERE persona_id=@0;`,
          [persona.personaId],
        );
      }
      await runner.query(
        `UPDATE seg.sesion_usuario SET fecha_revocacion=SYSUTCDATETIME(),motivo_revocacion=N'CUENTA_DESACTIVADA' WHERE cuenta_usuario_id=@0 AND fecha_revocacion IS NULL;`,
        [cuentaId],
      );
      await this.audit(runner, actorId, 'DESACTIVAR_CUENTA', cuentaId);
    });
  }
  async activar(actorId: number, cuentaId: number, version: string) {
    await this.database.transaction(async (runner) => {
      if (
        !(
          await runner.query(
            `UPDATE seg.cuenta_usuario SET estado='ACTIVA',estado_desde=SYSUTCDATETIME(),motivo_estado=NULL OUTPUT INSERTED.row_version rowVersion WHERE cuenta_usuario_id=@0 AND estado='DESACTIVADA' AND row_version=@1;`,
            [cuentaId, decodeVersion(version)],
          )
        )[0]
      )
        throw new ConflictException(
          'La cuenta ya fue modificada o no está desactivada. Actualice el detalle.',
        );
      await this.audit(runner, actorId, 'REACTIVAR_CUENTA', cuentaId);
    });
  }
  async resetear(actorId: number, cuentaId: number) {
    const temporary = `Rz!${randomBytes(18).toString('base64url')}`,
      hash = await this.hasher.hash(temporary),
      expiry = new Date(
        Date.now() + this.config.get('TEMP_PASSWORD_EXPIRATION_HOURS', { infer: true }) * 3600000,
      );
    await this.database.transaction(async (runner) => {
      if (
        !(
          await runner.query(
            `SELECT cuenta_usuario_id FROM seg.cuenta_usuario WITH(UPDLOCK,HOLDLOCK) WHERE cuenta_usuario_id=@0 AND estado='ACTIVA';`,
            [cuentaId],
          )
        )[0]
      )
        throw new ConflictException('Solo puede restablecer una cuenta activa.');
      if (
        !(
          await runner.query(
            `UPDATE seg.credencial_local SET hash_scrypt=@1,debe_cambiar_password=1,fecha_cambio=SYSUTCDATETIME(),fecha_expiracion_temporal=@2,fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL OUTPUT INSERTED.cuenta_usuario_id cuentaId WHERE cuenta_usuario_id=@0;`,
            [cuentaId, hash, expiry],
          )
        )[0]
      )
        throw new NotFoundException('Credencial no encontrada.');
      await runner.query(
        `UPDATE seg.sesion_usuario SET fecha_revocacion=SYSUTCDATETIME(),motivo_revocacion=N'RESETEO_CREDENCIAL' WHERE cuenta_usuario_id=@0 AND fecha_revocacion IS NULL;`,
        [cuentaId],
      );
      await this.audit(runner, actorId, 'RESET_PASSWORD_ADMIN', cuentaId);
    });
    return { cuentaId, passwordTemporal: temporary, fechaExpiracionTemporal: expiry };
  }

  private async accountRow(
    db: { query: Runner['query'] },
    cuentaId: number,
    lock = false,
  ): Promise<Record<string, unknown> | undefined> {
    return (
      (await db.query(
        `SELECT c.cuenta_usuario_id cuentaId,c.nombre_usuario nombreUsuario,c.estado,c.estado_desde estadoDesde,c.motivo_estado motivoEstado,c.fecha_creacion fechaCreacion,c.row_version rowVersion,p.persona_id personaId,p.nombres,p.apellidos FROM seg.cuenta_usuario c ${lock ? 'WITH(UPDLOCK,HOLDLOCK)' : ''} JOIN org.persona p ON p.persona_id=c.persona_id WHERE c.cuenta_usuario_id=@0;`,
        [cuentaId],
      )) as Record<string, unknown>[]
    )[0];
  }
  private mapAccount(row: Record<string, unknown>) {
    const { rowVersion, ...account } = row;
    return { ...account, version: encodeVersion(Buffer.from(rowVersion as Uint8Array)) };
  }
  private async validateRoles(runner: Runner, ids: number[]) {
    for (const id of new Set(ids))
      if (
        !(
          await runner.query(
            `SELECT 1 x FROM seg.rol_sistema WHERE rol_sistema_id=@0 AND estado='ACTIVO';`,
            [id],
          )
        )[0]
      )
        throw new BadRequestException('Se seleccionó un rol inexistente o inactivo.');
  }
  private async assertCanRemoveAdmin(runner: Runner, cuentaId: number) {
    const target = (await runner.query(
      `SELECT c.estado FROM seg.cuenta_usuario c WITH(UPDLOCK,HOLDLOCK) JOIN seg.asignacion_rol_cuenta a ON a.cuenta_usuario_id=c.cuenta_usuario_id AND a.vigente_hasta IS NULL JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id WHERE c.cuenta_usuario_id=@0 AND r.codigo='administrador';`,
      [cuentaId],
    )) as Array<{ estado: string }>;
    if (!target[0] || target[0].estado !== 'ACTIVA') return;
    const active = (await runner.query(
      `SELECT COUNT(*) total FROM seg.cuenta_usuario c WITH(UPDLOCK,HOLDLOCK) JOIN seg.asignacion_rol_cuenta a ON a.cuenta_usuario_id=c.cuenta_usuario_id AND a.vigente_hasta IS NULL JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id WHERE r.codigo='administrador' AND c.estado='ACTIVA';`,
    )) as Array<{ total: number }>;
    if ((active[0]?.total ?? 0) <= 1)
      throw new ConflictException('No se puede retirar el último administrador activo.');
  }
  private audit(runner: Runner, actorId: number, action: string, cuentaId: number) {
    return runner.query(
      `INSERT INTO aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle,valores_anteriores,valores_nuevos,contexto_tecnico,operacion_id) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'SEGURIDAD',@1,'CuentaUsuario',CONVERT(NVARCHAR(200),@2),'EXITO',NULL,NULL,NULL,NULL,NULL);`,
      [actorId, action, cuentaId],
    );
  }
}
