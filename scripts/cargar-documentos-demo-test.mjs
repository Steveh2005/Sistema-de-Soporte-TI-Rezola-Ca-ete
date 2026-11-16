import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const database = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const marker = 'M_DEMO_DOC_202611';
const note = 'DATOS FICTICIOS PARA PRUEBAS. Sin valor institucional. Pendiente de firmas reales.';
const root = new URL('../', import.meta.url);
const backend = new URL('apps/backend/', root);
const require = createRequire(new URL('package.json', backend));

async function verifyPdf(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const bytes = Buffer.concat(chunks);
  if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('Archivo PDF inválido.');
  return bytes.length;
}

async function main() {
  if (!process.argv.includes('--cargar-documentos-test'))
    throw new Error('Falta --cargar-documentos-test.');
  if (
    process.env.SQL_DATABASE !== database ||
    process.env.REZOLA_SQL_TEST_APPROVED !== 'true' ||
    process.env.SQL_SERVER?.toLowerCase() !== 'stevefx15z' ||
    process.env.NODE_ENV !== 'test'
  )
    throw new Error(
      'Solo se permite el entorno TEST aprobado. Use --env-file=.env.integration-test.local.',
    );
  // La preparación de fixtures usa el usuario migrator ya provisionado en TEST,
  // igual que cargar-demo-test.mjs. Solo afecta este proceso, nunca el servidor web.
  if (
    process.env.MIGRATION_SQL_DATABASE !== database ||
    process.env.MIGRATION_SQL_SERVER?.toLowerCase() !== 'stevefx15z' ||
    process.env.MIGRATION_SQL_USER !== 'rezola_soporte_ti_integration_migrator' ||
    !process.env.MIGRATION_SQL_PASSWORD
  )
    throw new Error('Falta la conexión migrator autorizada de TEST.');
  for (const key of [
    'SERVER',
    'PORT',
    'DATABASE',
    'USER',
    'PASSWORD',
    'ENCRYPT',
    'TRUST_SERVER_CERTIFICATE',
  ]) {
    const value = process.env[`MIGRATION_SQL_${key}`];
    if (value !== undefined) process.env[`SQL_${key}`] = value;
    else delete process.env[`SQL_${key}`];
  }
  console.log('Compilando backend para utilizar los servicios actuales...');
  const build = spawnSync(
    process.execPath,
    [fileURLToPath(new URL('node_modules/typescript/bin/tsc', root)), '-p', 'tsconfig.build.json'],
    { cwd: fileURLToPath(backend), stdio: 'inherit' },
  );
  if (build.error) throw build.error;
  if (build.status !== 0) throw new Error('Falló la compilación. No se cargaron documentos.');
  // Mismo directorio que dev-backend: los archivos privados se guardan donde los busca la API.
  process.chdir(fileURLToPath(backend));
  require('reflect-metadata');
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('./dist/app.module.js');
  const { DatabaseService } = require('./dist/infrastructure/database/database.service.js');
  const {
    FichasPedidoService,
  } = require('./dist/modules/fichas-pedido/application/fichas-pedido.service.js');
  const {
    AtencionFichaPedidoService,
  } = require('./dist/modules/fichas-pedido/application/atencion-ficha-pedido.service.js');
  const {
    FichasSoporteService,
  } = require('./dist/modules/fichas-pedido/application/fichas-soporte.service.js');
  const {
    FichasBajaService,
  } = require('./dist/modules/fichas-pedido/application/fichas-baja.service.js');
  const {
    ActasEntregaService,
  } = require('./dist/modules/actas-entrega/application/actas-entrega.service.js');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const db = app.get(DatabaseService);
    const [destination] = await db.query(
      "SELECT DB_NAME() nombre,LOWER(CAST(SERVERPROPERTY('MachineName') AS NVARCHAR(128))) servidor,SUSER_SNAME() login;",
    );
    if (
      destination.nombre !== database ||
      destination.servidor !== 'stevefx15z' ||
      destination.login !== 'rezola_soporte_ti_integration_migrator'
    )
      throw new Error('Destino real incorrecto.');
    const [actor] = await db.query(`SELECT c.cuenta_usuario_id id FROM seg.cuenta_usuario c
      WHERE c.nombre_usuario='stevefx15' AND c.estado='ACTIVA' AND EXISTS(
      SELECT 1 FROM seg.asignacion_rol_cuenta a JOIN seg.rol_sistema r ON r.rol_sistema_id=a.rol_sistema_id
      WHERE a.cuenta_usuario_id=c.cuenta_usuario_id AND r.codigo='administrador' AND r.estado='ACTIVO'
      AND a.vigente_desde<=SYSUTCDATETIME() AND (a.vigente_hasta IS NULL OR a.vigente_hasta>SYSUTCDATETIME()));`);
    if (!actor) throw new Error('Primero habilite stevefx15 como administrador de TEST.');
    const cases = [
      {
        n: 1,
        title: 'Pedido pendiente para iniciar atención',
        incident: 1,
        target: 'PENDIENTE',
        fs: false,
        fb: false,
      },
      {
        n: 2,
        title: 'Atención simple finalizada - ajuste de conexión',
        incident: 3,
        target: 'ATENDIDO',
        fs: false,
        fb: false,
      },
      {
        n: 3,
        title: 'Reparación de impresora con soporte técnico',
        incident: 2,
        target: 'EN_PROCESO',
        fs: true,
        fb: false,
      },
      {
        n: 4,
        title: 'Evaluación de UPS con recomendación de baja',
        incident: 4,
        target: 'EN_PROCESO',
        fs: true,
        fb: true,
      },
    ];
    // Validar todas las referencias antes de crear el primer documento; no se usan IDs fijos.
    for (const item of cases) {
      const [reference] = await db.query(
        `SELECT i.incidencia_id incidenciaId,i.bien_tecnologico_id bienId,
        s.unidad_solicitante_id unidadId,s.persona_solicitante_id personaId,b.descripcion_institucional equipo,
        p.nombres+' '+p.apellidos remitente,u.nombre_oficial unidad
        FROM sop.incidencia i JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
        JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=i.bien_tecnologico_id
        JOIN org.persona p ON p.persona_id=s.persona_solicitante_id
        JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=s.unidad_solicitante_id
        WHERE i.codigo=@0 AND b.observaciones LIKE 'M_DEMO_202611:%'`,
        [`M_DEMO_202611_INC_${item.incident}`],
      );
      if (!reference)
        throw new Error(
          `Falta la incidencia ficticia ${item.incident}. Ejecute primero cargar-demo-test.mjs.`,
        );
      item.reference = reference;
    }
    const [delivery] = await db.query(
      `SELECT a.unidad_organizacional_id unidadId,a.persona_id personaId,m.ubicacion_destino_id ubicacionId
      FROM org.asignacion_organizacional_persona a
      JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=a.unidad_organizacional_id
      JOIN inv.movimiento_bien m ON m.unidad_destino_id=u.unidad_organizacional_id
      WHERE u.nombre_oficial=@0 AND a.vigente_hasta IS NULL ORDER BY a.persona_id,m.secuencia DESC`,
      ['M_DEMO_202611 - Admisión'],
    );
    const goods = await db.query(
      `SELECT bien_tecnologico_id id FROM inv.bien_tecnologico
      WHERE descripcion_institucional IN (@0,@1) AND estado_validacion='VALIDADO' AND estado_patrimonial='ACTIVO'
      ORDER BY bien_tecnologico_id`,
      [
        'M_DEMO_202611 - Monitor de admisión',
        'M_DEMO_202611 - Computadora disponible para entrega',
      ],
    );
    if (!delivery || goods.length !== 2)
      throw new Error('Faltan destino o bienes elegibles para las actas ficticias.');
    const pedidos = app.get(FichasPedidoService),
      atencion = app.get(AtencionFichaPedidoService);
    const soporte = app.get(FichasSoporteService),
      baja = app.get(FichasBajaService),
      actas = app.get(ActasEntregaService);
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const summary = [];
    for (const item of cases) {
      const number = `${marker}_FP_${String(item.n).padStart(3, '0')}`;
      console.log(`Preparando ${number}...`);
      const existing = await db.query(
        'SELECT ficha_pedido_id id,observaciones FROM sop.ficha_pedido WHERE numero_documento=@0',
        [number],
      );
      if (existing.length) {
        if (existing.length !== 1 || existing[0].observaciones !== `${marker}: ${note}`)
          throw new Error(`Documento ocupado: ${number}.`);
        await verifyPdf((await pedidos.archivo(existing[0].id)).stream);
        for (const [required, rows, service, key] of [
          [item.fs, await soporte.listarPorFicha(existing[0].id), soporte, 'fichaSoporteTecnicoId'],
          [item.fb, await baja.listar(existing[0].id), baja, 'fichaBajaId'],
        ]) {
          if (!required) continue;
          if (!rows.length)
            throw new Error(
              `Carga anterior incompleta en ${number}: falta una ficha asociada. No se sobrescribe.`,
            );
          for (const row of rows) {
            const versions = await service.versiones(row[key]);
            if (!versions.length)
              throw new Error(`Carga anterior incompleta en ${number}: falta generar PDF.`);
            await verifyPdf(await service.archivo(row[key], versions[0].versionId));
          }
        }
        summary.push({
          documento: number,
          fichaPedidoId: existing[0].id,
          resultado: 'Ya existente; se conserva sin cambios',
        });
        continue;
      }
      const ref = item.reference;
      const created = await pedidos.crear(actor.id, {
        numeroDocumento: number,
        numeroExpediente: `${marker}_EXP_${item.n}`,
        fechaEmision: date,
        unidadId: ref.unidadId,
        personaId: ref.personaId,
        incidenciaId: ref.incidenciaId,
        observaciones: `${marker}: ${note}`,
        contenidoPedido: JSON.stringify({
          registroDocumento: `${marker}-${item.n}`,
          destinatario: 'Responsable ficticio de Informática',
          cargoDestinatario: 'Jefe de la Unidad de Estadística e Informática (demostración)',
          remitente: ref.remitente,
          cargoRemitente: `Personal ficticio de ${ref.unidad}`,
          asunto: `${marker} - ${item.title}`,
          lugar: 'San Luis, Cañete',
          cuerpo: `${note}\nSolicito la revisión del equipo indicado y el registro de las acciones técnicas realizadas.\nEscenario: ${item.title}. Los diagnósticos y recomendaciones son simulaciones de datos, no decisiones institucionales.`,
          equipos: ref.equipo,
          lema: 'DEMOSTRACIÓN - DATOS FICTICIOS',
        }),
      });
      const id = created.fichaPedidoId;
      // Se aplican comandos de dominio, nunca UPDATE manual de estados.
      await soporte.definirRequisito(actor.id, id, item.fs);
      await baja.requisito(actor.id, id, item.fb);
      let fsId, fbId;
      if (item.target !== 'PENDIENTE') {
        await atencion.iniciar(actor.id, id);
        await atencion.intervenir(actor.id, id, {
          diagnostico: item.fb
            ? 'DEMO: batería agotada y circuito de carga deteriorado.'
            : 'DEMO: falla identificada durante inspección y pruebas de funcionamiento.',
          accionesRealizadas: item.fs
            ? 'DEMO: inspección, pruebas eléctricas y elaboración de ficha técnica.'
            : 'DEMO: reconexión, limpieza de conectores y prueba de arranque.',
          solucionAplicada: item.fb
            ? 'DEMO: se emite evaluación técnica; disposición patrimonial pendiente.'
            : 'DEMO: funcionamiento verificado tras la intervención.',
          observaciones: note,
        });
        if (item.fs) {
          const result = await soporte.crear(actor.id, id, {
            fechaIntervencion: date,
            bienTecnologicoId: ref.bienId,
            problemaReportado: item.fb
              ? 'DEMO: UPS no mantiene la alimentación.'
              : 'DEMO: impresora no imprime y presenta atasco.',
            diagnostico: item.fb
              ? 'DEMO: batería sin autonomía y circuito deteriorado.'
              : 'DEMO: suciedad en rodillos y papel atascado.',
            trabajoRealizado: item.fb
              ? 'DEMO: medición de batería e inspección de placa.'
              : 'DEMO: retiro de papel, limpieza y prueba de impresión.',
            solucionResultado: item.fb
              ? 'DEMO: equipo permanece inoperativo; requiere evaluación de baja.'
              : 'DEMO: impresión de prueba satisfactoria.',
            observaciones: note,
          });
          fsId = result.fichaSoporteTecnicoId;
          await soporte.generarPdf(actor.id, fsId);
        }
        if (item.fb) {
          const result = await baja.crear(actor.id, id, {
            fechaEvaluacion: date,
            bienTecnologicoId: ref.bienId,
            diagnostico: 'DEMO: batería degradada y circuito de carga con falla.',
            justificacionBaja:
              'DEMO: costo ficticio de recuperación superior a la alternativa de reemplazo. Recomendación de prueba sin efecto patrimonial.',
            recomendacion: 'DAR_DE_BAJA',
            causales: [{ codigo: 'REPARACION_ONEROSA' }, { codigo: 'OBSOLESCENCIA_TECNICA' }],
            observaciones: note,
          });
          fbId = result.fichaBajaId;
          await baja.pdfGenerar(actor.id, fbId);
        }
        await atencion.confirmar(actor.id, id);
      }
      const detail = await pedidos.detalle(id);
      if (detail.estado !== item.target)
        throw new Error(`Estado inesperado de ${number}: ${detail.estado}`);
      const pdf = await pedidos.archivo(id);
      await verifyPdf(pdf.stream);
      if (fsId) {
        const versions = await soporte.versiones(fsId);
        await verifyPdf(await soporte.archivo(fsId, versions[0].versionId));
      }
      if (fbId) {
        const versions = await baja.versiones(fbId);
        await verifyPdf(await baja.archivo(fbId, versions[0].versionId));
      }
      summary.push({
        documento: number,
        fichaPedidoId: id,
        estado: detail.estado,
        soporteId: fsId,
        bajaId: fbId,
        pdf: 'VERIFICADO',
      });
    }
    for (const prepared of [false, true]) {
      const observations = `${marker}_ACTA_${prepared ? 'PREPARADA' : 'BORRADOR'}: ${note}`;
      const existing = await db.query(
        'SELECT acta_entrega_id id,estado FROM acta.acta_entrega WHERE observaciones=@0',
        [observations],
      );
      if (existing.length > 1) throw new Error('Hay actas demo duplicadas. Requiere revisión.');
      const created = existing.length
        ? { actaEntregaId: existing[0].id }
        : await actas.crear(actor.id, {
            fechaEntrega: new Date().toISOString(),
            unidadDestinoId: delivery.unidadId,
            ubicacionDestinoId: delivery.ubicacionId,
            receptorPersonaId: delivery.personaId,
            observaciones: observations,
          });
      const details = await db.query(
        `SELECT b.bien_tecnologico_id bienId FROM acta.detalle_acta_entrega d
        LEFT JOIN acta.detalle_acta_bien b ON b.detalle_acta_entrega_id=d.detalle_acta_entrega_id
        WHERE d.acta_entrega_id=@0`,
        [created.actaEntregaId],
      );
      if (
        details.some((d) => !goods.some((g) => g.id === d.bienId)) ||
        new Set(details.map((d) => d.bienId)).size !== details.length
      )
        throw new Error(
          `Acta ${created.actaEntregaId} modificada o con detalles inconsistentes. No se altera.`,
        );
      const missing = goods.filter((good) => !details.some((d) => d.bienId === good.id));
      if (missing.length && existing.length && existing[0].estado !== 'BORRADOR')
        throw new Error('Solo se puede completar un acta demo en BORRADOR.');
      for (const good of missing) await actas.agregarBien(actor.id, created.actaEntregaId, good.id);
      if (prepared && (!existing.length || existing[0].estado === 'BORRADOR'))
        await actas.preparar(created.actaEntregaId);
      const bytes = await actas.pdfProvisional(created.actaEntregaId);
      if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('PDF del acta inválido.');
      summary.push({
        actaEntregaId: created.actaEntregaId,
        estado: prepared ? 'PREPARADA' : 'BORRADOR',
        bienes: goods.length,
        pdf: 'VERIFICADO',
      });
    }
    console.log('DOCUMENTOS_DEMO_OK');
    console.log(JSON.stringify({ database, marker, documentos: summary }, null, 2));
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(`DOCUMENTOS_DEMO_FALLIDA: ${error.message}`);
  console.error(
    'La carga se guarda por etapas. Si falla, conserve la salida para revisar lo ya creado antes de reintentar.',
  );
  process.exitCode = 1;
});
