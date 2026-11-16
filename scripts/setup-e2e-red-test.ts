import sql from 'mssql';
import { ScryptPasswordHasher } from '../apps/backend/src/modules/seguridad/infrastructure/scrypt-password-hasher';

const database = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const usernameExpected = 'e2e_test_red';
const roleCode = 'e2e_test_red';
const required = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
};

async function main(): Promise<void> {
  if (process.env.REZOLA_E2E_ENV !== 'test' || process.env.REZOLA_SQL_TEST_APPROVED !== 'true')
    throw new Error('Fixture Red/IP requiere TEST aprobado explícitamente.');
  if (
    required('SQL_DATABASE') !== database ||
    required('MIGRATION_SQL_DATABASE') !== database ||
    required('MIGRATION_SQL_SERVER').toLowerCase() !== 'stevefx15z'
  )
    throw new Error('Destino E2E Red/IP no autorizado.');
  const username = required('E2E_RED_USERNAME').toLowerCase();
  if (username !== usernameExpected)
    throw new Error(`E2E_RED_USERNAME debe ser ${usernameExpected}.`);
  const passwordHash = await new ScryptPasswordHasher().hash(required('E2E_RED_PASSWORD'));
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
    const result = await new sql.Request(transaction)
      .input('username', sql.VarChar(100), username)
      .input('passwordHash', sql.VarChar(255), passwordHash).query(`
      IF DB_NAME()<>'${database}' OR @@SERVERNAME<>'Stevefx15z' OR (SELECT COUNT(*) FROM dbo.schema_migration)<>65 THROW 51000,'Destino E2E Red/IP no autorizado.',1;
      DECLARE @persona INT,@cuenta INT,@rol INT;
      SELECT @persona=persona_id FROM org.persona WITH(UPDLOCK,HOLDLOCK) WHERE nombres=N'E2E_TEST Red' AND apellidos=N'Integracion';
      IF @persona IS NULL BEGIN INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(N'E2E_TEST Red',N'Integracion',N'Fixture exclusiva E2E_TEST','ACTIVO'); SET @persona=SCOPE_IDENTITY(); END;
      SELECT @cuenta=cuenta_usuario_id FROM seg.cuenta_usuario WITH(UPDLOCK,HOLDLOCK) WHERE nombre_usuario=@username;
      IF @cuenta IS NULL BEGIN INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion) VALUES(@persona,@username,'ACTIVA',SYSUTCDATETIME(),N'Fixture E2E_TEST',SYSUTCDATETIME()); SET @cuenta=SCOPE_IDENTITY(); END
      ELSE IF EXISTS(SELECT 1 FROM seg.cuenta_usuario WHERE cuenta_usuario_id=@cuenta AND persona_id<>@persona) THROW 51000,'La cuenta E2E Red/IP no pertenece a su persona sintética.',1;
      IF EXISTS(SELECT 1 FROM seg.credencial_local WHERE cuenta_usuario_id=@cuenta) UPDATE seg.credencial_local SET hash_scrypt=@passwordHash,debe_cambiar_password=0,fecha_cambio=SYSUTCDATETIME(),fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL WHERE cuenta_usuario_id=@cuenta;
      ELSE INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos,ultimo_fallo,bloqueado_hasta) VALUES(@cuenta,@passwordHash,0,SYSUTCDATETIME(),0,NULL,NULL);
      SELECT @rol=rol_sistema_id FROM seg.rol_sistema WITH(UPDLOCK,HOLDLOCK) WHERE codigo='${roleCode}';
      IF @rol IS NULL BEGIN INSERT seg.rol_sistema(codigo,nombre,descripcion,estado) VALUES('${roleCode}',N'E2E_TEST Red/IP',N'Fixture exclusiva E2E_TEST','ACTIVO'); SET @rol=SCOPE_IDENTITY(); END;
      INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rol,permiso_id FROM seg.permiso WHERE codigo IN ('red.consultar','red.configurar') AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=seg.permiso.permiso_id);
      IF (SELECT COUNT(*) FROM seg.rol_permiso rp JOIN seg.permiso p ON p.permiso_id=rp.permiso_id WHERE rp.rol_sistema_id=@rol AND p.codigo IN ('red.consultar','red.configurar'))<>2 THROW 51000,'Permisos Red/IP no disponibles.',1;
      IF NOT EXISTS(SELECT 1 FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id=@cuenta AND rol_sistema_id=@rol AND vigente_hasta IS NULL) INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo) VALUES(@cuenta,@rol,SYSUTCDATETIME(),NULL,N'Fixture E2E_TEST');
      SELECT @cuenta cuentaId,@rol rolId;
    `);
    await transaction.commit();
    const row = result.recordset[0] as { cuentaId: number; rolId: number };
    console.log(`E2E_RED_FIXTURE_OK cuenta=${row.cuentaId} rol=${row.rolId}`);
  } catch (error) {
    await transaction.rollback();
    throw error;
  } finally {
    await pool.close();
  }
}
void main();
