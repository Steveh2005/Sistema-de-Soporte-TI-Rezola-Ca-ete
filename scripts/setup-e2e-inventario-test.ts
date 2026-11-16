import sql from 'mssql';
import { ScryptPasswordHasher } from '../apps/backend/src/modules/seguridad/infrastructure/scrypt-password-hasher';
const db = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST',
  role = 'e2e_test_inventario',
  marker = 'E2E_TEST_INVENTARIO';
const req = (n: string) => {
  const v = process.env[n]?.trim();
  if (!v) throw new Error(`Falta ${n}.`);
  return v;
};
async function main() {
  if (
    process.env.REZOLA_E2E_ENV !== 'test' ||
    process.env.REZOLA_SQL_TEST_APPROVED !== 'true' ||
    req('SQL_DATABASE') !== db ||
    req('MIGRATION_SQL_DATABASE') !== db ||
    req('MIGRATION_SQL_SERVER').toLowerCase() !== 'stevefx15z'
  )
    throw new Error('Destino E2E Inventario no autorizado.');
  const username = req('E2E_INVENTORY_USERNAME').toLowerCase(),
    hash = await new ScryptPasswordHasher().hash(req('E2E_INVENTORY_PASSWORD'));
  const p = await sql.connect({
    server: req('MIGRATION_SQL_SERVER'),
    port: Number(process.env.MIGRATION_SQL_PORT ?? 1433),
    database: db,
    user: req('MIGRATION_SQL_USER'),
    password: req('MIGRATION_SQL_PASSWORD'),
    options: {
      encrypt: process.env.MIGRATION_SQL_ENCRYPT !== 'false',
      trustServerCertificate: process.env.MIGRATION_SQL_TRUST_SERVER_CERTIFICATE === 'true',
      useUTC: true,
    },
  });
  const t = new sql.Transaction(p);
  try {
    await t.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    const r = await new sql.Request(t)
      .input('u', sql.VarChar(100), username)
      .input('h', sql.VarChar(255), hash).query(`
 IF DB_NAME()<>'${db}' THROW 51000,'TEST no válido.',1;
 DECLARE @p INT,@c INT,@r INT,@t INT,@b INT;
 SELECT @p=persona_id FROM org.persona WITH(UPDLOCK,HOLDLOCK) WHERE nombres=N'E2E_TEST Inventario' AND apellidos=N'Integracion';IF @p IS NULL BEGIN INSERT org.persona(nombres,apellidos,observaciones,estado)VALUES(N'E2E_TEST Inventario',N'Integracion',N'Fixture E2E_TEST','ACTIVO');SET @p=SCOPE_IDENTITY();END;
 SELECT @c=cuenta_usuario_id FROM seg.cuenta_usuario WITH(UPDLOCK,HOLDLOCK) WHERE nombre_usuario=@u;IF @c IS NULL BEGIN INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion)VALUES(@p,@u,'ACTIVA',SYSUTCDATETIME(),SYSUTCDATETIME());SET @c=SCOPE_IDENTITY();END;
 IF EXISTS(SELECT 1 FROM seg.credencial_local WHERE cuenta_usuario_id=@c) UPDATE seg.credencial_local SET hash_scrypt=@h,debe_cambiar_password=0,fecha_cambio=SYSUTCDATETIME(),fallos_consecutivos=0,ultimo_fallo=NULL,bloqueado_hasta=NULL WHERE cuenta_usuario_id=@c; ELSE INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos,ultimo_fallo,bloqueado_hasta)VALUES(@c,@h,0,SYSUTCDATETIME(),0,NULL,NULL);
 SELECT @r=rol_sistema_id FROM seg.rol_sistema WITH(UPDLOCK,HOLDLOCK) WHERE codigo='${role}';IF @r IS NULL BEGIN INSERT seg.rol_sistema(codigo,nombre,descripcion,estado)VALUES('${role}',N'E2E_TEST Inventario',N'Fixture E2E_TEST','ACTIVO');SET @r=SCOPE_IDENTITY();END;
 INSERT seg.rol_permiso(rol_sistema_id,permiso_id)SELECT @r,permiso_id FROM seg.permiso WHERE codigo='inventario.bienes.consultar' AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso x WHERE x.rol_sistema_id=@r AND x.permiso_id=seg.permiso.permiso_id);IF NOT EXISTS(SELECT 1 FROM seg.rol_permiso x JOIN seg.permiso q ON q.permiso_id=x.permiso_id WHERE x.rol_sistema_id=@r AND q.codigo='inventario.bienes.consultar')THROW 51000,'Permiso no disponible.',1;
 IF NOT EXISTS(SELECT 1 FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id=@c AND rol_sistema_id=@r AND vigente_hasta IS NULL)INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde,motivo)VALUES(@c,@r,SYSUTCDATETIME(),N'Fixture E2E_TEST');
 SELECT @t=tipo_elemento_tecnologico_id FROM inv.tipo_elemento_tecnologico WITH(UPDLOCK,HOLDLOCK) WHERE codigo='${marker}_TIPO';IF @t IS NULL BEGIN INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado)VALUES('${marker}_TIPO',N'E2E_TEST Tipo tecnológico','ACTIVO');SET @t=SCOPE_IDENTITY();END;
 SELECT @b=bien_tecnologico_id FROM inv.bien_tecnologico WITH(UPDLOCK,HOLDLOCK) WHERE descripcion_institucional=N'${marker}_BIEN';IF @b IS NULL BEGIN INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,marca_id,modelo_tecnologico_id,descripcion_institucional,color,fecha_adquisicion,condicion,estado_tecnico,estado_patrimonial,estado_validacion,observaciones)VALUES(@t,NULL,NULL,N'${marker}_BIEN',NULL,NULL,'OPERATIVO','BUENO','ACTIVO','VALIDADO',N'Fixture E2E_TEST');SET @b=SCOPE_IDENTITY();END;SELECT @c cuentaId,@r rolId,@b bienId;`);
    await t.commit();
    console.log(
      `E2E_INVENTARIO_FIXTURE_OK cuenta=${r.recordset[0].cuentaId} rol=${r.recordset[0].rolId} bien=${r.recordset[0].bienId}`,
    );
  } catch (e) {
    await t.rollback();
    throw e;
  } finally {
    await p.close();
  }
}
void main();
