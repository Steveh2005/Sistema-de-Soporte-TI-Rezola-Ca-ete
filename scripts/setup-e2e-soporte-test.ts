import sql from 'mssql';
import { ScryptPasswordHasher } from '../apps/backend/src/modules/seguridad/infrastructure/scrypt-password-hasher';

const database = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const roleCode = 'e2e_test_soporte';
const usernameExpected = 'e2e_test_soporte';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
}

async function main(): Promise<void> {
  if (process.env.REZOLA_E2E_ENV !== 'test' || process.env.REZOLA_SQL_TEST_APPROVED !== 'true')
    throw new Error('Fixture E2E de Soporte requiere selecciÃ³n TEST aprobada explÃ­citamente.');
  if (required('SQL_DATABASE') !== database || required('MIGRATION_SQL_DATABASE') !== database)
    throw new Error('Fixture E2E de Soporte rechaza cualquier base distinta de TEST.');
  if (required('MIGRATION_SQL_SERVER').toLowerCase() !== 'stevefx15z')
    throw new Error('Fixture E2E de Soporte rechaza una instancia distinta de Stevefx15z.');

  const username = required('E2E_SUPPORT_USERNAME').toLowerCase();
  if (username !== usernameExpected)
    throw new Error(`E2E_SUPPORT_USERNAME debe ser ${usernameExpected}.`);
  const passwordHash = await new ScryptPasswordHasher().hash(required('E2E_SUPPORT_PASSWORD'));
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
        IF DB_NAME() <> '${database}' OR @@SERVERNAME <> 'Stevefx15z'
          THROW 51000, 'Destino E2E de Soporte no autorizado.', 1;
        IF (SELECT COUNT(*) FROM dbo.schema_migration) <> 65
          THROW 51000, 'Migraciones E2E incompletas.', 1;

        DECLARE @persona INT, @cuenta INT, @rol INT, @unidad INT, @clasificacion INT,
                @solicitud INT, @incidencia INT;

        SELECT @persona=persona_id FROM org.persona WITH(UPDLOCK,HOLDLOCK)
          WHERE nombres=N'E2E_TEST Soporte' AND apellidos=N'Integracion';
        IF @persona IS NULL BEGIN
          INSERT org.persona(nombres,apellidos,observaciones,estado)
            VALUES(N'E2E_TEST Soporte',N'Integracion',N'Fixture sintÃ©tica exclusiva E2E_TEST','ACTIVO');
          SET @persona=SCOPE_IDENTITY();
        END;

        SELECT @cuenta=cuenta_usuario_id FROM seg.cuenta_usuario WITH(UPDLOCK,HOLDLOCK)
          WHERE nombre_usuario=@username;
        IF @cuenta IS NULL BEGIN
          INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,motivo_estado,fecha_creacion)
            VALUES(@persona,@username,'ACTIVA',SYSUTCDATETIME(),N'Fixture E2E_TEST',SYSUTCDATETIME());
          SET @cuenta=SCOPE_IDENTITY();
        END
        ELSE IF EXISTS(SELECT 1 FROM seg.cuenta_usuario WHERE cuenta_usuario_id=@cuenta AND persona_id<>@persona)
          THROW 51000, 'La cuenta E2E de Soporte no pertenece a su persona sintÃ©tica.', 1;

        IF EXISTS(SELECT 1 FROM seg.credencial_local WHERE cuenta_usuario_id=@cuenta)
          UPDATE seg.credencial_local SET hash_scrypt=@passwordHash,debe_cambiar_password=0,
            fecha_cambio=SYSUTCDATETIME(),fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL
            WHERE cuenta_usuario_id=@cuenta;
        ELSE
          INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,
            fallos_consecutivos,ultimo_fallo,bloqueado_hasta)
            VALUES(@cuenta,@passwordHash,0,SYSUTCDATETIME(),0,NULL,NULL);

        SELECT @rol=rol_sistema_id FROM seg.rol_sistema WITH(UPDLOCK,HOLDLOCK) WHERE codigo='${roleCode}';
        IF @rol IS NULL BEGIN
          INSERT seg.rol_sistema(codigo,nombre,descripcion,estado)
            VALUES('${roleCode}',N'E2E_TEST Soporte',N'Fixture sintÃ©tica exclusiva de integraciÃ³n','ACTIVO');
          SET @rol=SCOPE_IDENTITY();
        END;
        INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
          SELECT @rol,permiso_id FROM seg.permiso
          WHERE codigo IN ('soporte.solicitudes.consultar','soporte.incidencias.consultar')
            AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=seg.permiso.permiso_id);
        IF (SELECT COUNT(*) FROM seg.rol_permiso rp INNER JOIN seg.permiso p ON p.permiso_id=rp.permiso_id
            WHERE rp.rol_sistema_id=@rol AND p.codigo IN ('soporte.solicitudes.consultar','soporte.incidencias.consultar')) <> 2
          THROW 51000, 'Permisos E2E de Soporte requeridos no existen.', 1;
        IF NOT EXISTS(SELECT 1 FROM seg.asignacion_rol_cuenta
          WHERE cuenta_usuario_id=@cuenta AND rol_sistema_id=@rol AND vigente_hasta IS NULL)
          INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,vigente_hasta,motivo)
            VALUES(@cuenta,@rol,SYSUTCDATETIME(),NULL,N'Fixture E2E_TEST');

        SELECT @unidad=unidad_organizacional_id FROM org.unidad_organizacional WITH(UPDLOCK,HOLDLOCK)
          WHERE nombre_oficial=N'E2E_TEST Unidad Soporte';
        IF @unidad IS NULL BEGIN
          INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones)
            VALUES(NULL,N'E2E_TEST Unidad Soporte','E2E_TEST',NULL,'ACTIVA',N'Fixture E2E_TEST');
          SET @unidad=SCOPE_IDENTITY();
        END;
        SELECT @clasificacion=clasificacion_incidencia_id FROM sop.clasificacion_incidencia WITH(UPDLOCK,HOLDLOCK)
          WHERE codigo='E2E_TEST_SOPORTE_CLASIFICACION';
        IF @clasificacion IS NULL BEGIN
          INSERT sop.clasificacion_incidencia(codigo,nombre,descripcion,estado)
            VALUES('E2E_TEST_SOPORTE_CLASIFICACION',N'E2E_TEST ClasificaciÃ³n Soporte',N'Fixture E2E_TEST','ACTIVO');
          SET @clasificacion=SCOPE_IDENTITY();
        END;
        SELECT @solicitud=solicitud_soporte_id FROM sop.solicitud_soporte WITH(UPDLOCK,HOLDLOCK)
          WHERE asunto=N'E2E_TEST_SOPORTE_SOLICITUD';
        IF @solicitud IS NULL BEGIN
          INSERT sop.solicitud_soporte(referencias_externas,fecha_recepcion,asunto,descripcion,unidad_solicitante_id,
            persona_solicitante_id,remitente_snapshot,observaciones)
            VALUES(N'E2E_TEST_REF',SYSUTCDATETIME(),N'E2E_TEST_SOPORTE_SOLICITUD',N'Fixture sintÃ©tica E2E_TEST de M04.',
              @unidad,@persona,N'E2E_TEST Soporte',N'Fixture E2E_TEST');
          SET @solicitud=SCOPE_IDENTITY();
        END;
        SELECT @incidencia=incidencia_id FROM sop.incidencia WITH(UPDLOCK,HOLDLOCK)
          WHERE codigo='E2E_TEST_INC_001';
        IF @incidencia IS NULL BEGIN
          INSERT sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,bien_tecnologico_id,
            referencia_original_bien,problema,impacto,severidad,observaciones)
            VALUES('E2E_TEST_INC_001',@solicitud,@clasificacion,NULL,NULL,N'E2E_TEST_INCIDENTE',
              'BAJO','BAJA',N'Fixture E2E_TEST');
          SET @incidencia=SCOPE_IDENTITY();
        END;
        IF NOT EXISTS(SELECT 1 FROM sop.cambio_estado_incidencia WHERE incidencia_id=@incidencia AND secuencia=1)
          INSERT sop.cambio_estado_incidencia(incidencia_id,secuencia,estado_anterior,estado_nuevo,motivo,observaciones)
            VALUES(@incidencia,1,NULL,'REGISTRADA',NULL,N'Fixture E2E_TEST');
        SELECT @cuenta cuentaId,@rol rolId,@solicitud solicitudId,@incidencia incidenciaId;
      `);
    await transaction.commit();
    const row = result.recordset[0];
    console.log(
      `E2E_SOPORTE_FIXTURE_OK cuenta=${row.cuentaId} rol=${row.rolId} solicitud=${row.solicitudId} incidencia=${row.incidenciaId}`,
    );
  } catch (error) {
    await transaction.rollback();
    throw error;
  } finally {
    await pool.close();
  }
}

void main();
