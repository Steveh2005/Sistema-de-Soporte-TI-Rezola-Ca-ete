import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import sql from 'mssql';

// Copia autorizada de una sola cuenta DEV a TEST. Nunca escribe en DEV.
const username = 'stevefx15';
const sourceDatabase = 'REZOLA_SOPORTE_TI_DEV';
const targetDatabase = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const marker = 'COPIA_ADMIN_STEVEFX15_DEV_A_TEST';

function configuration(env, prefix, database) {
  const value = (key) => env[`${prefix}${key}`]?.trim();
  if (value('SQL_DATABASE') !== database) throw new Error('Base configurada incorrecta.');
  if (!value('SQL_SERVER') || !value('SQL_USER') || !value('SQL_PASSWORD'))
    throw new Error('Conexión SQL incompleta en el archivo local.');
  return {
    server: value('SQL_SERVER'),
    port: Number(value('SQL_PORT') ?? 1433),
    database,
    user: value('SQL_USER'),
    password: value('SQL_PASSWORD'),
    options: {
      encrypt: value('SQL_ENCRYPT') !== 'false',
      trustServerCertificate: value('SQL_TRUST_SERVER_CERTIFICATE') === 'true',
      useUTC: true,
    },
  };
}

async function main() {
  if (!process.argv.includes('--copiar-a-test')) throw new Error('Falta --copiar-a-test.');
  const root = new URL('../', import.meta.url);
  const sourceEnv = parseEnv(await readFile(new URL('.env.local', root), 'utf8'));
  const targetEnv = parseEnv(await readFile(new URL('.env.integration-test.local', root), 'utf8'));
  if (targetEnv.REZOLA_SQL_TEST_APPROVED !== 'true' || targetEnv.SQL_DATABASE !== targetDatabase)
    throw new Error('Se requiere la base TEST aprobada.');
  const source = new sql.ConnectionPool(configuration(sourceEnv, '', sourceDatabase));
  const target = new sql.ConnectionPool(configuration(targetEnv, 'MIGRATION_', targetDatabase));
  try {
    await source.connect();
    // Consulta parametrizada; el hash solo vive en memoria y no se imprime ni se guarda en archivos.
    const result = await source.request().input('username', sql.VarChar(100), username).query(`
      IF DB_NAME() <> '${sourceDatabase}' THROW 51000,'Origen incorrecto.',1;
      SELECT p.nombres,p.apellidos,c.hash_scrypt,c.fecha_cambio
      FROM seg.cuenta_usuario u
      JOIN org.persona p ON p.persona_id=u.persona_id
      JOIN seg.credencial_local c ON c.cuenta_usuario_id=u.cuenta_usuario_id
      WHERE u.nombre_usuario=@username AND u.estado='ACTIVA' AND p.estado='ACTIVO'
        AND c.debe_cambiar_password=0
        AND EXISTS(SELECT 1 FROM seg.asignacion_rol_cuenta a JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id
          WHERE a.cuenta_usuario_id=u.cuenta_usuario_id AND r.codigo='administrador' AND r.estado='ACTIVO'
          AND a.vigente_desde<=SYSUTCDATETIME() AND (a.vigente_hasta IS NULL OR a.vigente_hasta>SYSUTCDATETIME()));`);
    if (result.recordset.length !== 1)
      throw new Error(
        'No se encontró stevefx15 como administrador activo con contraseña definitiva en DEV.',
      );
    const account = result.recordset[0];
    if (!account.hash_scrypt?.startsWith('$scrypt$'))
      throw new Error('Formato de credencial no admitido.');
    await target.connect();
    const transaction = new sql.Transaction(target);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    try {
      const written = await new sql.Request(transaction)
        .input('username', sql.VarChar(100), username)
        .input('marker', sql.NVarChar(1000), marker)
        .input('names', sql.NVarChar(100), account.nombres)
        .input('lastNames', sql.NVarChar(150), account.apellidos)
        .input('hash', sql.VarChar(255), account.hash_scrypt)
        .input('changed', sql.DateTime2(0), account.fecha_cambio).query(`
          IF DB_NAME()<>'${targetDatabase}' OR LOWER(CAST(SERVERPROPERTY('MachineName') AS NVARCHAR(128)))<>'stevefx15z'
            THROW 51000,'Destino TEST incorrecto.',1;
          DECLARE @role INT,@person INT,@user INT;
          SELECT @role=rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador' AND estado='ACTIVO';
          IF @role IS NULL THROW 51000,'No existe el rol administrador activo en TEST.',1;
          SELECT @user=cuenta_usuario_id,@person=persona_id FROM seg.cuenta_usuario WITH(UPDLOCK,HOLDLOCK) WHERE nombre_usuario=@username;
          IF @user IS NOT NULL AND NOT EXISTS(SELECT 1 FROM org.persona WHERE persona_id=@person AND observaciones=@marker)
            THROW 51000,'Ya existe stevefx15 en TEST y no fue creado por este script. No se modifica.',1;
          IF @user IS NULL
          BEGIN
            INSERT org.persona(nombres,apellidos,estado,observaciones) VALUES(@names,@lastNames,'ACTIVO',@marker);
            SET @person=SCOPE_IDENTITY();
            INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion)
              VALUES(@person,@username,'ACTIVA',SYSUTCDATETIME(),@marker,SYSUTCDATETIME());
            SET @user=SCOPE_IDENTITY();
          END;
          IF EXISTS(SELECT 1 FROM seg.cuenta_usuario WHERE cuenta_usuario_id=@user AND estado<>'ACTIVA')
            THROW 51000,'La copia TEST fue desactivada o bloqueada. No se reactiva automáticamente.',1;
          IF EXISTS(SELECT 1 FROM seg.credencial_local WHERE cuenta_usuario_id=@user)
            UPDATE seg.credencial_local SET hash_scrypt=@hash,debe_cambiar_password=0,fecha_cambio=@changed,
              fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL,fecha_expiracion_temporal=NULL WHERE cuenta_usuario_id=@user;
          ELSE INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos)
            VALUES(@user,@hash,0,@changed,0);
          IF NOT EXISTS(SELECT 1 FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id=@user AND rol_sistema_id=@role
            AND vigente_desde<=SYSUTCDATETIME() AND (vigente_hasta IS NULL OR vigente_hasta>SYSUTCDATETIME()))
          BEGIN
            IF EXISTS(SELECT 1 FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id=@user AND rol_sistema_id=@role AND vigente_hasta IS NULL)
              THROW 51000,'Hay una asignación futura abierta que requiere revisión.',1;
            INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,motivo)
              VALUES(@user,@role,SYSUTCDATETIME(),@marker);
          END;
          INSERT aud.registro_auditoria(fecha_evento,tipo_actor,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle)
            VALUES(SYSUTCDATETIME(),'SISTEMA','SEGURIDAD','COPIA_CUENTA_DEV_A_TEST','CuentaUsuario',CONVERT(NVARCHAR(200),@user),'EXITO',@marker);
          SELECT @user cuentaId;`);
      await transaction.commit();
      console.log(
        `CUENTA_TEST_OK usuario=${username} cuentaId=${written.recordset[0].cuentaId} base=${targetDatabase}`,
      );
      console.log('Use la misma contraseña de DEV. DEV no fue modificado.');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } finally {
    await Promise.allSettled([source.close(), target.close()]);
  }
}

main().catch((error) => {
  console.error(`CUENTA_TEST_FALLIDA: ${error.message}`);
  process.exitCode = 1;
});
