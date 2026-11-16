import sql from 'mssql';

const marker = 'DEMO_INV_202611';
const allowedDatabases = new Set(['REZOLA_SOPORTE_TI_DEV', 'REZOLA_SOPORTE_TI_INTEGRATION_TEST']);

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
};

if (!process.argv.includes('--cargar-catalogo-demo'))
  throw new Error('Use --cargar-catalogo-demo para agregar el catálogo ficticio.');

const database = required('SQL_DATABASE');
if (!allowedDatabases.has(database))
  throw new Error('La carga ficticia solo está permitida en DEV o INTEGRATION_TEST.');

const pool = await new sql.ConnectionPool({
  server: required('SQL_SERVER'),
  port: Number(process.env.SQL_PORT ?? 1433),
  database,
  user: required('SQL_USER'),
  password: required('SQL_PASSWORD'),
  connectionTimeout: 10000,
  requestTimeout: 30000,
  options: {
    encrypt: process.env.SQL_ENCRYPT !== 'false',
    trustServerCertificate: process.env.SQL_TRUST_SERVER_CERTIFICATE === 'true',
    useUTC: true,
  },
}).connect();

try {
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  const request = async (statement, values = {}) => {
    const query = new sql.Request(transaction);
    for (const [name, value] of Object.entries(values)) query.input(name, value);
    return (await query.query(statement)).recordset;
  };

  const catalog = [
    ['DEMO_LAPTOP', 'Laptop de demostración'],
    ['DEMO_PC', 'Computadora de escritorio de demostración'],
    ['DEMO_IMPRESORA', 'Impresora de demostración'],
    ['DEMO_COMPONENTE', 'Componentes y accesorios'],
  ];
  for (const [code, name] of catalog) {
    const demoCode = `${marker}_${code}`;
    await request(
      `IF NOT EXISTS (SELECT 1 FROM inv.tipo_elemento_tecnologico WHERE codigo=@code)
         INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@code,@name,'ACTIVO');`,
      { code: demoCode, name },
    );
  }

  const brands = ['Demo Tecnología', 'Demo Office', 'Rezola Demo', 'ASUS', 'Logitech'];
  for (const name of brands)
    await request(
      `IF NOT EXISTS (SELECT 1 FROM inv.marca WHERE nombre=@name)
         INSERT inv.marca(nombre,descripcion,estado) VALUES(@name,@description,'ACTIVO');`,
      { name, description: `Datos ficticios para pruebas manuales. ${marker}` },
    );

  await request(
    `IF NOT EXISTS (SELECT 1 FROM inv.tipo_identificador_bien WHERE codigo='PATRIMONIAL')
       INSERT inv.tipo_identificador_bien(codigo,nombre,alcance_unicidad,estado)
       VALUES('PATRIMONIAL','Código patrimonial','GLOBAL','ACTIVO');`,
  );

  const modelosDemo = [
    ['Demo Tecnología', 'Modelo de prueba Demo Tecnología'],
    ['Demo Office', 'Modelo de prueba Demo Office'],
    ['Rezola Demo', 'Modelo de prueba Rezola Demo'],
    ['ASUS', 'VivoBook 15'],
    ['ASUS', 'ExpertBook B1'],
    ['ASUS', 'ProArt PA278QV'],
    ['Logitech', 'M185'],
    ['Logitech', 'K120'],
    ['Logitech', 'C920'],
  ];
  for (const [marca, denominacion] of modelosDemo)
    await request(
      `INSERT inv.modelo_tecnologico(tipo_elemento_tecnologico_id,marca_id,denominacion,estado)
       SELECT tipo.tipo_elemento_tecnologico_id, marca.marca_id, @denominacion, 'ACTIVO'
       FROM inv.tipo_elemento_tecnologico tipo
       INNER JOIN inv.marca marca ON marca.nombre=@marca
       WHERE tipo.estado='ACTIVO'
         AND NOT EXISTS (
           SELECT 1 FROM inv.modelo_tecnologico modelo
           WHERE modelo.tipo_elemento_tecnologico_id=tipo.tipo_elemento_tecnologico_id
             AND modelo.marca_id=marca.marca_id
             AND modelo.denominacion=@denominacion
         );`,
      { marca, denominacion },
    );

  await request(
    `INSERT inv.modelo_tecnologico(tipo_elemento_tecnologico_id,marca_id,denominacion,estado)
     SELECT tipo.tipo_elemento_tecnologico_id, marca.marca_id,
       CONCAT('Modelo de prueba ', marca.nombre, ' - ', tipo.nombre), 'ACTIVO'
     FROM inv.tipo_elemento_tecnologico tipo
     CROSS JOIN inv.marca marca
     WHERE tipo.estado='ACTIVO' AND marca.nombre IN ('Demo Tecnología','Demo Office','Rezola Demo')
       AND NOT EXISTS (
         SELECT 1 FROM inv.modelo_tecnologico modelo
         WHERE modelo.tipo_elemento_tecnologico_id=tipo.tipo_elemento_tecnologico_id
           AND modelo.marca_id=marca.marca_id
           AND modelo.denominacion=CONCAT('Modelo de prueba ', marca.nombre, ' - ', tipo.nombre)
       );`,
  );
  await transaction.commit();
  console.log(`CATALOGO_DEMO_OK base=${database}`);
} catch (error) {
  await pool.close();
  throw error;
}
await pool.close();
