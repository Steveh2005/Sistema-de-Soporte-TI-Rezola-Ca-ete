import sql from 'mssql';
import { ScryptPasswordHasher } from '../apps/backend/src/modules/seguridad/infrastructure/scrypt-password-hasher';

const database = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const roleCode = 'e2e_test_fichas_uei';
const personName = 'E2E_TEST Fichas';
const personLastName = 'Integracion';
const unitName = 'E2E_TEST Unidad Fichas';
const locationName = 'E2E_TEST Ubicacion Fichas';
const documentNumber = 'E2E_TEST_FP_001';
const caseNumber = 'E2E_TEST_EXP_001';

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
}

async function main() {
  if (process.env.REZOLA_E2E_ENV !== 'test' || process.env.REZOLA_SQL_TEST_APPROVED !== 'true')
    throw new Error('Fixture E2E requiere selección TEST aprobada explícitamente.');
  if (required('MIGRATION_SQL_DATABASE') !== database || required('SQL_DATABASE') !== database)
    throw new Error('Fixture E2E rechaza cualquier base distinta de TEST.');
  if (required('MIGRATION_SQL_SERVER').toLowerCase() !== 'stevefx15z')
    throw new Error('Fixture E2E rechaza una instancia distinta de Stevefx15z.');
  const username = required('E2E_TEST_USERNAME').toLowerCase();
  const password = required('E2E_TEST_PASSWORD');
  const hash = await new ScryptPasswordHasher().hash(password);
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
  const tx = new sql.Transaction(pool);
  try {
    await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    const result = await new sql.Request(tx)
      .input('username', sql.VarChar(100), username)
      .input('hash', sql.VarChar(255), hash).query(`
      IF DB_NAME() <> '${database}' THROW 51000, 'Destino E2E no autorizado.', 1;
      IF EXISTS (
        SELECT migration_id
        FROM (VALUES
          ('000540_create_sop_fichas_pedido.sql'),
          ('000560_create_sop_atencion_ficha_pedido.sql'),
          ('000580_create_sop_fichas_soporte_tecnico.sql'),
          ('000590_create_sop_fichas_baja.sql'),
          ('000740_create_actas_entrega_v11.sql')
        ) requeridas(migration_id)
        WHERE NOT EXISTS (
          SELECT 1 FROM dbo.schema_migration aplicada
          WHERE aplicada.migration_id = requeridas.migration_id
        )
      ) THROW 51000, 'Migraciones E2E de Fichas incompletas.', 1;
      DECLARE @persona INT, @cuenta INT, @rol INT, @unidad INT, @ubicacion INT, @ficha INT;
      SELECT @persona=persona_id FROM org.persona WITH(UPDLOCK,HOLDLOCK) WHERE nombres=N'${personName}' AND apellidos=N'${personLastName}';
      IF @persona IS NULL BEGIN INSERT org.persona(nombres,apellidos,observaciones,estado) VALUES(N'${personName}',N'${personLastName}',N'Fixture sintética exclusiva E2E_TEST','ACTIVO'); SET @persona=SCOPE_IDENTITY(); END;
      SELECT @cuenta=cuenta_usuario_id FROM seg.cuenta_usuario WITH(UPDLOCK,HOLDLOCK) WHERE nombre_usuario=@username;
      IF @cuenta IS NULL BEGIN INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion) VALUES(@persona,@username,'ACTIVA',SYSUTCDATETIME(),N'Fixture E2E_TEST',SYSUTCDATETIME()); SET @cuenta=SCOPE_IDENTITY(); END;
      IF NOT EXISTS(SELECT 1 FROM seg.credencial_local WHERE cuenta_usuario_id=@cuenta) INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos,ultimo_fallo,bloqueado_hasta) VALUES(@cuenta,@hash,0,SYSUTCDATETIME(),0,NULL,NULL);
      ELSE UPDATE seg.credencial_local SET hash_scrypt=@hash,debe_cambiar_password=0,fecha_cambio=SYSUTCDATETIME(),fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL WHERE cuenta_usuario_id=@cuenta;
      SELECT @rol=rol_sistema_id FROM seg.rol_sistema WITH(UPDLOCK,HOLDLOCK) WHERE codigo='${roleCode}';
      IF @rol IS NULL BEGIN INSERT seg.rol_sistema(codigo,nombre,descripcion,estado) VALUES('${roleCode}',N'E2E_TEST Fichas UEI',N'Fixture sintética exclusiva de integración','ACTIVO'); SET @rol=SCOPE_IDENTITY(); END;
      INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rol,permiso_id FROM seg.permiso WHERE codigo IN ('soporte.fichas.pedido.consultar','soporte.fichas.pedido.crear','soporte.fichas.pedido.atender','soporte.fichas.soporte.consultar','soporte.fichas.baja.consultar','organizacion.consultar','actas.entrega.consultar','actas.entrega.crear') AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=seg.permiso.permiso_id);
      IF (SELECT COUNT(*) FROM seg.rol_permiso rp INNER JOIN seg.permiso p ON p.permiso_id=rp.permiso_id WHERE rp.rol_sistema_id=@rol AND p.codigo IN ('soporte.fichas.pedido.consultar','soporte.fichas.pedido.crear','soporte.fichas.pedido.atender','soporte.fichas.soporte.consultar','soporte.fichas.baja.consultar','organizacion.consultar','actas.entrega.consultar','actas.entrega.crear')) <> 8 THROW 51000, 'Permisos E2E requeridos no existen.', 1;
      INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
      SELECT @rol,permiso_id FROM seg.permiso p WHERE codigo='soporte.fichas.pedido.actualizar'
      AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=p.permiso_id);
      IF NOT EXISTS(SELECT 1 FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id=@cuenta AND rol_sistema_id=@rol AND vigente_hasta IS NULL) INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo) VALUES(@cuenta,@rol,SYSUTCDATETIME(),NULL,N'Fixture E2E_TEST');
      SELECT @unidad=unidad_organizacional_id FROM org.unidad_organizacional WITH(UPDLOCK,HOLDLOCK) WHERE nombre_oficial=N'${unitName}';
      IF @unidad IS NULL BEGIN INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(NULL,N'${unitName}','E2E_TEST',NULL,'ACTIVA',N'Fixture E2E_TEST'); SET @unidad=SCOPE_IDENTITY(); END;
      SELECT @ubicacion=ubicacion_fisica_id FROM org.ubicacion_fisica WITH(UPDLOCK,HOLDLOCK) WHERE nombre=N'${locationName}';
      IF @ubicacion IS NULL BEGIN INSERT org.ubicacion_fisica(ubicacion_padre_id,nombre,tipo_ubicacion,estado,observaciones) VALUES(NULL,N'${locationName}','SEDE','ACTIVA',N'Fixture E2E_TEST'); SET @ubicacion=SCOPE_IDENTITY(); END;
      SELECT @ficha=ficha_pedido_id FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE numero_documento=N'${documentNumber}' AND numero_expediente=N'${caseNumber}';
      IF @ficha IS NULL BEGIN INSERT sop.ficha_pedido(numero_documento,numero_expediente,fecha_emision,fecha_aprobacion_fisica,unidad_solicitante_id,persona_solicitante_id,cuenta_registradora_id,incidencia_id,estado,observaciones) VALUES(N'${documentNumber}',N'${caseNumber}',CONVERT(date,SYSUTCDATETIME()),CONVERT(date,SYSUTCDATETIME()),@unidad,@persona,@cuenta,NULL,'PENDIENTE',N'Fixture E2E_TEST'); SET @ficha=SCOPE_IDENTITY(); END;
      SELECT @cuenta cuentaId,@rol rolId,@ficha fichaId;`);
    await tx.commit();
    console.log(
      `E2E_FIXTURE_OK cuenta=${result.recordset[0].cuentaId} rol=${result.recordset[0].rolId} ficha=${result.recordset[0].fichaId}`,
    );
  } catch (error) {
    await tx.rollback();
    throw error;
  } finally {
    await pool.close();
  }
}
void main();
