import sql from 'mssql';
import { ScryptPasswordHasher } from '../apps/backend/src/modules/seguridad/infrastructure/scrypt-password-hasher';

const database = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const server = 'stevefx15z';
const roleCode = 'administrador.pruebas';

// Permisos materializados, adecuados para datos exclusivamente sintéticos de TEST.
// Se excluye organizacion.funciones.asignar: una designación institucional no se
// sustituye por una cuenta de pruebas, incluso en la base de integración.
const permittedCodes = [
  'inventario.asignaciones.actualizar',
  'inventario.asignaciones.consultar',
  'inventario.asignaciones.crear',
  'inventario.bienes.actualizar',
  'inventario.bienes.consultar',
  'inventario.bienes.crear',
  'inventario.identificadores.actualizar',
  'inventario.identificadores.consultar',
  'inventario.identificadores.crear',
  'inventario.movimientos.consultar',
  'inventario.movimientos.registrar',
  'organizacion.consultar',
  'organizacion.estructura.administrar',
  'organizacion.personas.asignar',
  'prioridad.politicas.administrar',
  'prioridad.politicas.consultar',
  'red.configurar',
  'red.consultar',
  'red.interfaces.configurar',
  'red.interfaces.consultar',
  'seguridad.usuarios.administrar',
  'soporte.clasificaciones.administrar',
  'soporte.fichas.baja.actualizar',
  'soporte.fichas.baja.consultar',
  'soporte.fichas.baja.crear',
  'soporte.fichas.baja.generar.pdf',
  'soporte.fichas.pedido.actualizar',
  'soporte.fichas.pedido.atender',
  'soporte.fichas.pedido.consultar',
  'soporte.fichas.pedido.crear',
  'soporte.fichas.pedido.definir.requisito.fb',
  'soporte.fichas.pedido.definir.requisito.fs',
  'soporte.fichas.soporte.actualizar',
  'soporte.fichas.soporte.consultar',
  'soporte.fichas.soporte.crear',
  'soporte.fichas.soporte.generar.pdf',
  'soporte.incidencias.actualizar',
  'soporte.incidencias.consultar',
  'soporte.incidencias.crear',
  'soporte.incidencias.estado.cambiar',
  'soporte.incidencias.prioridad.ajustar',
  'soporte.solicitudes.actualizar',
  'soporte.solicitudes.consultar',
  'soporte.solicitudes.crear',
  'stock.componentes.actualizar',
  'stock.componentes.consultar',
  'stock.componentes.crear',
] as const;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
}

function assertSyntheticUsername(username: string): void {
  // Se conserva el identificador inicial aprobado y se permiten variantes
  // explícitamente sintéticas; así nunca se reutiliza una cuenta institucional.
  if (!/^(rezola_admin_test|e2e_test_admin_[a-z0-9_]{1,70})$/.test(username)) {
    throw new Error(
      'ADMIN_TEST_USERNAME debe ser rezola_admin_test o iniciar con e2e_test_admin_.',
    );
  }
}

async function main(): Promise<void> {
  if (process.env.REZOLA_E2E_ENV !== 'test' || process.env.REZOLA_SQL_TEST_APPROVED !== 'true') {
    throw new Error(
      'La fixture administrativa requiere REZOLA_E2E_ENV=test y TEST aprobado explícitamente.',
    );
  }
  if (required('SQL_DATABASE') !== database || required('MIGRATION_SQL_DATABASE') !== database) {
    throw new Error('La fixture administrativa rechaza cualquier base distinta de TEST.');
  }
  if (
    required('SQL_SERVER').toLowerCase() !== server ||
    required('MIGRATION_SQL_SERVER').toLowerCase() !== server
  ) {
    throw new Error('La fixture administrativa rechaza una instancia distinta de Stevefx15z.');
  }
  const username = required('ADMIN_TEST_USERNAME').toLowerCase();
  assertSyntheticUsername(username);
  const passwordHash = await new ScryptPasswordHasher().hash(required('ADMIN_TEST_PASSWORD'));

  const pool = await sql.connect({
    server: required('MIGRATION_SQL_SERVER'),
    port: Number(process.env.MIGRATION_SQL_PORT ?? 1433),
    database,
    user: required('MIGRATION_SQL_USER'),
    password: required('MIGRATION_SQL_PASSWORD'),
    options: {
      encrypt: process.env.MIGRATION_SQL_ENCRYPT !== 'false',
      trustServerCertificate: process.env.MIGRATION_SQL_TRUST_SERVER_CERTIFICATE === 'true',
      useUTC: true,
    },
  });
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    const request = new sql.Request(transaction)
      .input('username', sql.VarChar(100), username)
      .input('passwordHash', sql.VarChar(255), passwordHash)
      .input('roleCode', sql.VarChar(100), roleCode);
    permittedCodes.forEach((code, index) =>
      request.input(`permission${index}`, sql.VarChar(150), code),
    );
    const parameters = permittedCodes.map((_, index) => `@permission${index}`).join(',');
    const result = await request.query(`
      IF DB_NAME() <> '${database}' OR @@SERVERNAME <> 'Stevefx15z'
        THROW 51000, 'Destino de fixture administrativa no autorizado.', 1;
      IF (SELECT COUNT(*) FROM dbo.schema_migration) <> 65
        THROW 51000, 'Migraciones de TEST incompletas.', 1;
      IF (SELECT COUNT(*) FROM seg.permiso WHERE codigo IN (${parameters}) AND estado='ACTIVO') <> ${permittedCodes.length}
        THROW 51000, 'El catálogo de permisos no coincide con la lista autorizada de TEST.', 1;
      IF EXISTS (SELECT 1 FROM seg.permiso WHERE codigo IN ('documentos.firmar','mantenimiento.confirmar'))
        THROW 51000, 'Hay permisos institucionales no materializados que requieren revisión explícita.', 1;

      DECLARE @persona INT, @cuenta INT, @rol INT;
      SELECT @persona=persona_id FROM org.persona WITH (UPDLOCK,HOLDLOCK)
        WHERE nombres=N'E2E_TEST_ADMIN_GENERAL' AND apellidos=N'Integracion';
      IF @persona IS NULL BEGIN
        INSERT org.persona(nombres,apellidos,observaciones,estado)
        VALUES(N'E2E_TEST_ADMIN_GENERAL',N'Integracion',N'Fixture exclusiva TEST local','ACTIVO');
        SET @persona=SCOPE_IDENTITY();
      END;

      SELECT @cuenta=cuenta_usuario_id FROM seg.cuenta_usuario WITH (UPDLOCK,HOLDLOCK) WHERE nombre_usuario=@username;
      IF @cuenta IS NULL BEGIN
        INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion)
        VALUES(@persona,@username,'ACTIVA',SYSUTCDATETIME(),N'Fixture exclusiva TEST local',SYSUTCDATETIME());
        SET @cuenta=SCOPE_IDENTITY();
      END
      ELSE IF EXISTS (SELECT 1 FROM seg.cuenta_usuario WHERE cuenta_usuario_id=@cuenta AND persona_id<>@persona)
        THROW 51000, 'La cuenta de pruebas ya pertenece a otra persona.', 1;
      ELSE
        UPDATE seg.cuenta_usuario SET estado='ACTIVA',estado_desde=SYSUTCDATETIME(),motivo_estado=N'Fixture exclusiva TEST local'
        WHERE cuenta_usuario_id=@cuenta;

      IF EXISTS (SELECT 1 FROM seg.credencial_local WHERE cuenta_usuario_id=@cuenta)
        UPDATE seg.credencial_local SET hash_scrypt=@passwordHash,debe_cambiar_password=0,fecha_cambio=SYSUTCDATETIME(),fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL WHERE cuenta_usuario_id=@cuenta;
      ELSE
        INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos,ultimo_fallo,bloqueado_hasta)
        VALUES(@cuenta,@passwordHash,0,SYSUTCDATETIME(),0,NULL,NULL);

      SELECT @rol=rol_sistema_id FROM seg.rol_sistema WITH (UPDLOCK,HOLDLOCK) WHERE codigo=@roleCode;
      IF @rol IS NULL BEGIN
        INSERT seg.rol_sistema(codigo,nombre,descripcion,estado)
        VALUES(@roleCode,N'Administrador General de Pruebas',N'Fixture exclusiva TEST local; no concede autoridad institucional.','ACTIVO');
        SET @rol=SCOPE_IDENTITY();
      END
      ELSE IF EXISTS (SELECT 1 FROM seg.rol_sistema WHERE rol_sistema_id=@rol AND nombre<>N'Administrador General de Pruebas')
        THROW 51000, 'El código de rol de pruebas ya tiene una identidad distinta.', 1;

      IF EXISTS (
        SELECT 1 FROM seg.rol_permiso rp JOIN seg.permiso p ON p.permiso_id=rp.permiso_id
        WHERE rp.rol_sistema_id=@rol AND p.codigo NOT IN (${parameters})
      ) THROW 51000, 'El rol de pruebas contiene permisos no autorizados.', 1;
      INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
      SELECT @rol,p.permiso_id FROM seg.permiso p WHERE p.codigo IN (${parameters}) AND p.estado='ACTIVO'
      AND NOT EXISTS (SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=p.permiso_id);

      IF EXISTS (
        SELECT 1 FROM seg.asignacion_rol_cuenta a JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id
        WHERE a.cuenta_usuario_id=@cuenta AND a.vigente_hasta IS NULL AND r.codigo<>@roleCode
      ) THROW 51000, 'La cuenta de pruebas ya tiene un rol vigente no autorizado.', 1;
      IF NOT EXISTS (SELECT 1 FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id=@cuenta AND rol_sistema_id=@rol AND vigente_hasta IS NULL)
        INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo)
        VALUES(@cuenta,@rol,SYSUTCDATETIME(),NULL,N'Fixture exclusiva TEST local');

      SELECT @cuenta cuentaId,@rol rolId,
        (SELECT COUNT(*) FROM seg.rol_permiso WHERE rol_sistema_id=@rol) permisosAsignados;
      SELECT p.codigo FROM seg.rol_permiso rp JOIN seg.permiso p ON p.permiso_id=rp.permiso_id
        WHERE rp.rol_sistema_id=@rol ORDER BY p.codigo;
    `);
    await transaction.commit();
    const summary = result.recordsets[0]?.[0] as
      { cuentaId: number; rolId: number; permisosAsignados: number } | undefined;
    const codes = (result.recordsets[1] ?? []).map((row) => String(row.codigo)).join(',');
    if (!summary || summary.permisosAsignados !== permittedCodes.length)
      throw new Error('La fixture no pudo verificar los permisos asignados.');
    console.log(
      `E2E_ADMIN_FIXTURE_OK cuenta=${summary.cuentaId} rol=${summary.rolId} permisos=${summary.permisosAsignados}`,
    );
    console.log(`E2E_ADMIN_PERMISSIONS=${codes}`);
  } catch (error) {
    await transaction.rollback();
    throw error;
  } finally {
    await pool.close();
  }
}

void main();
