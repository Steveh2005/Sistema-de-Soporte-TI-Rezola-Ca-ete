import sql from 'mssql';

// Fixture manual exclusiva de TEST. No cambia esquema, usuarios, permisos ni datos existentes.
const database = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const marker = 'M_DEMO_202611';
const note = `${marker}: DATOS FICTICIOS para pruebas manuales; sin valor institucional.`;
const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}. Use --env-file=.env.integration-test.local`);
  return value;
};

async function main() {
  if (!process.argv.includes('--cargar-demo-test'))
    throw new Error('Use --cargar-demo-test para ejecutar la carga ficticia.');
  if (required('SQL_DATABASE') !== database || required('MIGRATION_SQL_DATABASE') !== database)
    throw new Error('Se rechaza cualquier destino distinto de la base aislada TEST.');
  if (required('MIGRATION_SQL_SERVER').toLowerCase() !== 'stevefx15z')
    throw new Error('Servidor de pruebas distinto del verificado.');
  const pool = await new sql.ConnectionPool({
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
  }).connect();
  const tx = new sql.Transaction(pool);
  let started = false;
  try {
    await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    started = true;
    const query = async (statement, values = {}) => {
      const request = new sql.Request(tx);
      for (const [key, value] of Object.entries(values)) request.input(key, value);
      return (await request.query(statement)).recordset;
    };
    await query(`IF DB_NAME() <> '${database}' OR LOWER(CAST(SERVERPROPERTY('MachineName') AS NVARCHAR(128))) <> 'stevefx15z'
      THROW 51000, 'Destino de prueba incorrecto.', 1;
      IF NOT EXISTS(SELECT 1 FROM dbo.schema_migration WHERE migration_id='000820_create_software_licencias_v11.sql')
      THROW 51000, 'Faltan migraciones requeridas por la demo.', 1;`);
    const [{ now }] = await query('SELECT DATEADD(day,-7,SYSUTCDATETIME()) AS now;');
    const unitIds = [],
      locationIds = [],
      personIds = [],
      assetIds = [];
    const areas = ['Informática', 'Admisión', 'Farmacia', 'Logística'];
    for (const area of areas) {
      const name = `${marker} - ${area}`;
      const [unit] = await query(
        `
        IF NOT EXISTS(SELECT 1 FROM org.unidad_organizacional WITH(UPDLOCK,HOLDLOCK) WHERE nombre_oficial=@name)
          INSERT org.unidad_organizacional(nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones)
          VALUES(@name,'UNIDAD','NORMAL','ACTIVA',@note);
        SELECT unidad_organizacional_id id FROM org.unidad_organizacional WHERE nombre_oficial=@name;`,
        { name, note },
      );
      const [location] = await query(
        `
        IF NOT EXISTS(SELECT 1 FROM org.ubicacion_fisica WITH(UPDLOCK,HOLDLOCK) WHERE nombre=@name)
          INSERT org.ubicacion_fisica(nombre,tipo_ubicacion,estado,observaciones) VALUES(@name,'AMBIENTE','ACTIVA',@note);
        SELECT ubicacion_fisica_id id FROM org.ubicacion_fisica WHERE nombre=@name;`,
        { name, note },
      );
      unitIds.push(unit.id);
      locationIds.push(location.id);
    }
    const people = [
      ['Diego', 'Torres', 0],
      ['Lucía', 'Ramos', 0],
      ['Ana', 'Vargas', 1],
      ['Marco', 'Salas', 2],
      ['Elena', 'Castro', 3],
      ['Pablo', 'Medina', 1],
    ];
    for (const [firstName, lastName, area] of people) {
      const name = `${marker} ${firstName}`;
      const [person] = await query(
        `
        IF NOT EXISTS(SELECT 1 FROM org.persona WITH(UPDLOCK,HOLDLOCK) WHERE nombres=@name AND apellidos=@lastName)
          INSERT org.persona(nombres,apellidos,estado,observaciones) VALUES(@name,@lastName,'ACTIVO',@note);
        SELECT persona_id id FROM org.persona WHERE nombres=@name AND apellidos=@lastName;`,
        { name, lastName, note },
      );
      personIds.push(person.id);
      // Solo inicializar personas sin historia: las reasignaciones hechas durante la prueba se conservan.
      await query(
        `IF NOT EXISTS(SELECT 1 FROM org.asignacion_organizacional_persona WHERE persona_id=@person)
        INSERT org.asignacion_organizacional_persona(persona_id,unidad_organizacional_id,cargo_referencia,vigente_desde,observaciones)
        VALUES(@person,@unit,N'Personal ficticio de prueba',@now,@note);`,
        { person: person.id, unit: unitIds[area], now, note },
      );
    }
    const [{ id: identifierType }] = await query(
      `
      IF NOT EXISTS(SELECT 1 FROM inv.tipo_identificador_bien WITH(UPDLOCK,HOLDLOCK) WHERE codigo=@code)
        INSERT inv.tipo_identificador_bien(codigo,nombre,alcance_unicidad,estado)
        VALUES(@code,N'Código patrimonial ficticio (DEMO)','GLOBAL','ACTIVO');
      SELECT tipo_identificador_bien_id id FROM inv.tipo_identificador_bien WHERE codigo=@code;`,
      { code: `${marker}_PATRIMONIAL` },
    );
    const assets = [
      ['PC', 'Computadora de admisión', 1, 2, 'BUENO', 'OPERATIVO'],
      ['IMP', 'Impresora de farmacia', 2, 3, 'MALO_POR_REPARAR', 'INOPERATIVO'],
      ['PC', 'Computadora de logística', 3, 4, 'REGULAR', 'OPERATIVO'],
      ['PORT', 'Portátil de informática', 0, 0, 'BUENO', 'OPERATIVO'],
      ['MON', 'Monitor de admisión', 1, 5, 'BUENO', 'OPERATIVO'],
      ['UPS', 'UPS de informática', 0, 1, 'MALO_POR_REPARAR', 'INOPERATIVO'],
      ['IMP', 'Impresora de logística', 3, 4, 'BUENO', 'OPERATIVO'],
      ['PC', 'Computadora disponible para entrega', 0, 0, 'BUENO', 'OPERATIVO'],
    ];
    for (let i = 0; i < assets.length; i++) {
      const [kind, description, area, owner, technical, condition] = assets[i];
      const code = `${marker}_${kind}`;
      const [{ id: type }] = await query(
        `
        IF NOT EXISTS(SELECT 1 FROM inv.tipo_elemento_tecnologico WITH(UPDLOCK,HOLDLOCK) WHERE codigo=@code)
          INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@code,@name,'ACTIVO');
        SELECT tipo_elemento_tecnologico_id id FROM inv.tipo_elemento_tecnologico WHERE codigo=@code;`,
        { code, name: `${marker} ${kind}` },
      );
      const name = `${marker} - ${description}`;
      const [{ id: asset }] = await query(
        `
        IF NOT EXISTS(SELECT 1 FROM inv.bien_tecnologico WITH(UPDLOCK,HOLDLOCK) WHERE descripcion_institucional=@name)
          INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,color,condicion,estado_tecnico,estado_patrimonial,estado_validacion,observaciones)
          VALUES(@type,@name,N'Negro',@condition,@technical,'ACTIVO','VALIDADO',@note);
        SELECT bien_tecnologico_id id FROM inv.bien_tecnologico WHERE descripcion_institucional=@name;`,
        { name, type, condition, technical, note },
      );
      assetIds.push(asset);
      const patrimonial = `DEMO-PAT-${String(i + 1).padStart(3, '0')}`;
      await query(
        `
        IF NOT EXISTS(SELECT 1 FROM inv.identificador_bien WHERE bien_tecnologico_id=@asset AND tipo_identificador_bien_id=@identifierType)
          BEGIN
          IF EXISTS(SELECT 1 FROM inv.identificador_bien WHERE tipo_identificador_bien_id=@identifierType AND valor=@patrimonial)
            THROW 51000,'Código de demo ocupado por otro bien.',1;
          INSERT inv.identificador_bien(bien_tecnologico_id,tipo_identificador_bien_id,valor,vigente_desde)
          VALUES(@asset,@identifierType,@patrimonial,@now);
          END;
        IF NOT EXISTS(SELECT 1 FROM inv.movimiento_bien WHERE bien_tecnologico_id=@asset)
          INSERT inv.movimiento_bien(bien_tecnologico_id,secuencia,tipo_movimiento,fecha_efectiva,unidad_destino_id,ubicacion_destino_id,motivo,observaciones)
          VALUES(@asset,1,'REGULARIZACION_INICIAL',@now,@unit,@location,@note,@note);
        IF NOT EXISTS(SELECT 1 FROM inv.asignacion_bien WHERE bien_tecnologico_id=@asset)
          INSERT inv.asignacion_bien(bien_tecnologico_id,modalidad,unidad_organizacional_id,persona_id,vigente_desde,observaciones)
          VALUES(@asset,'INDIVIDUAL',@unit,@person,@now,@note);`,
        {
          asset,
          identifierType,
          patrimonial,
          now,
          unit: unitIds[area],
          location: locationIds[area],
          person: personIds[owner],
          note,
        },
      );
    }
    const [{ id: classification }] = await query(
      `
      IF NOT EXISTS(SELECT 1 FROM sop.clasificacion_incidencia WITH(UPDLOCK,HOLDLOCK) WHERE codigo=@code)
        INSERT sop.clasificacion_incidencia(codigo,nombre,descripcion,estado) VALUES(@code,N'DEMO - Hardware',@note,'ACTIVO');
      SELECT clasificacion_incidencia_id id FROM sop.clasificacion_incidencia WHERE codigo=@code;`,
      { code: `${marker}_HARDWARE`, note },
    );
    const problems = [
      'Equipo no inicia al presionar encendido',
      'Impresora no imprime y muestra atasco',
      'Equipo lento al abrir aplicaciones',
      'Batería UPS no mantiene carga',
    ];
    const assetIndexes = [0, 1, 2, 5];
    for (let i = 0; i < problems.length; i++) {
      const assetIndex = assetIndexes[i];
      const [, , area, owner] = assets[assetIndex];
      const code = `${marker}_INC_${i + 1}`;
      const [{ id: request }] = await query(
        `
        IF NOT EXISTS(SELECT 1 FROM sop.solicitud_soporte WITH(UPDLOCK,HOLDLOCK) WHERE referencias_externas=@code)
          INSERT sop.solicitud_soporte(referencias_externas,asunto,descripcion,unidad_solicitante_id,persona_solicitante_id,remitente_snapshot,observaciones)
          VALUES(@code,@subject,@problem,@unit,@person,N'Solicitante ficticio DEMO',@note);
        SELECT solicitud_soporte_id id FROM sop.solicitud_soporte WHERE referencias_externas=@code;`,
        {
          code,
          subject: `${marker} - ${problems[i]}`,
          problem: problems[i],
          unit: unitIds[area],
          person: personIds[owner],
          note,
        },
      );
      await query(
        `
        IF NOT EXISTS(SELECT 1 FROM sop.incidencia WITH(UPDLOCK,HOLDLOCK) WHERE codigo=@code)
        BEGIN
          INSERT sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,bien_tecnologico_id,problema,impacto,severidad,observaciones)
          VALUES(@code,@request,@classification,@asset,@problem,'MEDIO','MEDIA',@note);
          DECLARE @inc INT= SCOPE_IDENTITY();
          INSERT sop.cambio_estado_incidencia(incidencia_id,secuencia,estado_nuevo,observaciones) VALUES(@inc,1,'REGISTRADA',@note);
          INSERT sop.determinacion_prioridad_incidencia(incidencia_id,secuencia,tipo,criticidad_snapshot,impacto_snapshot,severidad_snapshot,prioridad_snapshot,motivo_ajuste)
          VALUES(@inc,1,'AJUSTE_MANUAL','NORMAL','MEDIO','MEDIA','MEDIA',@note);
        END;`,
        { code, request, classification, asset: assetIds[assetIndex], problem: problems[i], note },
      );
    }
    for (const [index, name, quantity] of [
      [0, 'Memoria RAM de prueba', 5],
      [1, 'Cable USB de prueba', 10],
      [2, 'Disco SSD de prueba', 3],
    ]) {
      const type = (
        await query(
          'SELECT tipo_elemento_tecnologico_id id FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@id;',
          { id: assetIds[0] },
        )
      )[0].id;
      await query(
        `
        IF NOT EXISTS(SELECT 1 FROM stock.componente_accesorio WITH(UPDLOCK,HOLDLOCK) WHERE denominacion=@name)
        BEGIN
          INSERT stock.componente_accesorio(tipo_elemento_tecnologico_id,denominacion,modalidad,observaciones)
          VALUES(@type,@name,'POR_CANTIDAD',@note);
          DECLARE @component INT=SCOPE_IDENTITY();
          INSERT stock.movimiento_componente(componente_accesorio_id,tipo,cantidad,ubicacion_destino_id,fecha_efectiva,procedencia,motivo,observaciones)
          VALUES(@component,'ENTRADA',@quantity,@location,@now,@note,@note,@note);
        END;`,
        { name: `${marker} - ${name}`, type, quantity, location: locationIds[0], now, note },
      );
      void index;
    }
    // Dos tabletas individuales: se usan para probar el flujo de Acta de Entrega.
    const tabletType = (
      await query(
        'SELECT tipo_elemento_tecnologico_id id FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@id;',
        { id: assetIds[0] },
      )
    )[0].id;
    const tabletName = `${marker} - Tableta de firma digital`;
    const [tablet] = await query(
      `IF NOT EXISTS(SELECT 1 FROM stock.componente_accesorio WHERE denominacion=@name)
         INSERT stock.componente_accesorio(tipo_elemento_tecnologico_id,denominacion,modalidad,estado,observaciones)
         VALUES(@type,@name,'INDIVIDUAL','ACTIVO',@note);
       SELECT componente_accesorio_id id FROM stock.componente_accesorio WHERE denominacion=@name;`,
      { type: tabletType, name: tabletName, note },
    );
    for (const [code, serial] of [
      ['DEMO-TAB-001', 'WACOM-DEMO-001'],
      ['DEMO-TAB-002', 'WACOM-DEMO-002'],
    ])
      await query(
        `IF NOT EXISTS(SELECT 1 FROM stock.unidad_componente WHERE componente_accesorio_id=@component AND codigo=@code)
           INSERT stock.unidad_componente(componente_accesorio_id,codigo,serie,estado,observaciones)
           VALUES(@component,@code,@serial,'NORMAL',@note);`,
        { component: tablet.id, code, serial, note },
      );
    for (const [name, regime] of [
      ['Suite ofimática libre de prueba', 'LIBRE'],
      ['Aplicación controlada de prueba', 'CONTROLADO'],
    ]) {
      await query(
        `
        IF NOT EXISTS(SELECT 1 FROM sw.producto_software WITH(UPDLOCK,HOLDLOCK) WHERE nombre=@name)
        BEGIN
          INSERT sw.producto_software(nombre,regimen_control,descripcion,observaciones) VALUES(@name,@regime,@note,@note);
          DECLARE @product INT=SCOPE_IDENTITY();
          INSERT sw.version_software(producto_software_id,etiqueta) VALUES(@product,N'1.0 DEMO');
          IF @regime='CONTROLADO'
            INSERT sw.licencia_software(producto_software_id,cantidad_derechos,modalidad,referencia_compra,observaciones)
            VALUES(@product,1,'PERPETUA',N'DEMO SIN VALOR COMERCIAL',@note);
        END;`,
        { name: `${marker} - ${name}`, regime, note },
      );
    }
    const summary = {
      database,
      marker,
      personas: personIds,
      unidades: unitIds,
      ambientes: locationIds,
      bienes: assetIds.map((id, i) => ({
        id,
        codigo: `DEMO-PAT-${String(i + 1).padStart(3, '0')}`,
      })),
      tabletasActa: ['DEMO-TAB-001', 'DEMO-TAB-002'],
      incidencias: problems.map((_, i) => `${marker}_INC_${i + 1}`),
    };
    if (process.argv.includes('--validar-sin-guardar')) {
      await tx.rollback();
      started = false;
      console.log('DEMO_VALIDADA_SIN_GUARDAR (ROLLBACK)');
    } else {
      await tx.commit();
      started = false;
      console.log('DEMO_CARGADA_OK');
    }
    console.log(JSON.stringify(summary, null, 2));
  } catch (error) {
    if (started) await tx.rollback();
    throw error;
  } finally {
    await pool.close();
  }
}

main().catch((error) => {
  // No imprimir la configuración ni objetos de conexión que puedan contener secretos.
  console.error(`CARGA_DEMO_FALLIDA: ${error.message}`);
  process.exitCode = 1;
});
