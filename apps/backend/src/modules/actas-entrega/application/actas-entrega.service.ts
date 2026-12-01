import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { PdfActaEntregaGenerator } from '../infrastructure/pdf-acta-entrega.generator';

type CrearActaInput = {
  unidadDestinoId: number;
  ubicacionDestinoId: number;
  receptorPersonaId: number;
  entregadorPersonaId?: number;
  observaciones?: string;
  items: { codigoPatrimonial: string }[];
};
type PasoFirmaActa = 'ENTREGADOR' | 'RECEPTOR';

@Injectable()
export class ActasEntregaService {
  constructor(
    private readonly db: DatabaseService,
    private readonly pdf: PdfActaEntregaGenerator,
  ) {}
  listar() {
    return this.db.query(
      `SELECT a.acta_entrega_id actaEntregaId,a.fecha_entrega fechaEntrega,a.unidad_destino_id unidadDestinoId,u.nombre_oficial unidadNombre,a.ubicacion_destino_id ubicacionDestinoId,l.nombre ubicacionNombre,a.estado,a.observaciones,COUNT(d.detalle_acta_entrega_id) cantidadBienes,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM acta.firma_acta_entrega f WHERE f.acta_entrega_id=a.acta_entrega_id AND f.paso='ENTREGADOR') THEN 1 ELSE 0 END AS bit) firmaEntregador,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM acta.firma_acta_entrega f WHERE f.acta_entrega_id=a.acta_entrega_id AND f.paso='RECEPTOR') THEN 1 ELSE 0 END AS bit) firmaReceptor
       FROM acta.acta_entrega a INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=a.unidad_destino_id INNER JOIN org.ubicacion_fisica l ON l.ubicacion_fisica_id=a.ubicacion_destino_id LEFT JOIN acta.detalle_acta_entrega d ON d.acta_entrega_id=a.acta_entrega_id GROUP BY a.acta_entrega_id,a.fecha_entrega,a.unidad_destino_id,u.nombre_oficial,a.ubicacion_destino_id,l.nombre,a.estado,a.observaciones ORDER BY a.acta_entrega_id DESC`,
    );
  }
  crear(cuentaId: number, input: CrearActaInput) {
    return this.db.transaction(async (r) => {
      const codes = input.items.map((item) => item.codigoPatrimonial.trim());
      if (!codes.length || codes.some((code) => !code) || new Set(codes).size !== codes.length)
        throw new BadRequestException('Registre al menos un código patrimonial distinto por ítem.');
      const esAdministrador = await this.esAdministrador(r, cuentaId);
      let cuentaEntregadoraId = cuentaId;
      if (esAdministrador) {
        if (!input.entregadorPersonaId)
          throw new UnprocessableEntityException('Seleccione al especialista de turno que realizará la entrega.');
        cuentaEntregadoraId = await this.obtenerCuentaEntregadora(r, input.entregadorPersonaId);
      } else if (input.entregadorPersonaId) {
        throw new ForbiddenException('Solo un Administrador puede seleccionar al especialista entregador.');
      }
      await this.validarEspecialistaEnTurno(r, cuentaEntregadoraId, new Date());
      const receiver = (
        await r.query(
          `SELECT p.persona_id personaId
           FROM org.persona p
           INNER JOIN seg.cuenta_usuario c ON c.persona_id=p.persona_id AND c.estado='ACTIVA'
           INNER JOIN org.asignacion_organizacional_persona ao ON ao.persona_id=p.persona_id
             AND ao.unidad_organizacional_id=@1 AND ao.vigente_desde<=SYSUTCDATETIME()
             AND (ao.vigente_hasta IS NULL OR ao.vigente_hasta>SYSUTCDATETIME())
           WHERE p.persona_id=@0 AND p.estado='ACTIVO'`,
          [input.receptorPersonaId, input.unidadDestinoId],
        )
      )[0];
      if (!receiver)
        throw new UnprocessableEntityException('El receptor debe tener una cuenta activa y pertenecer a la unidad destino.');
      const header = (
        await r.query(
          'INSERT acta.acta_entrega(fecha_entrega,cuenta_entregadora_id,receptor_persona_id,unidad_destino_id,ubicacion_destino_id,observaciones) OUTPUT inserted.acta_entrega_id id VALUES(SYSUTCDATETIME(),@0,@1,@2,@3,@4)',
          [
            cuentaEntregadoraId,
            input.receptorPersonaId,
            input.unidadDestinoId,
            input.ubicacionDestinoId,
            input.observaciones?.trim() || null,
          ],
        )
      )[0];
      for (let index = 0; index < codes.length; index++) {
        const code = codes[index];
        const bienRegistrado = (
          await r.query(
            `SELECT b.bien_tecnologico_id bienId,b.condicion,b.estado_validacion estadoValidacion,b.estado_patrimonial estadoPatrimonial
             FROM inv.identificador_bien i
             INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id
             INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=i.bien_tecnologico_id
             WHERE i.vigente_hasta IS NULL AND t.codigo LIKE '%PATRIMONIAL%' AND i.valor=@0`,
            [code],
          )
        )[0];
        const bien = bienRegistrado?.estadoValidacion === 'VALIDADO' && bienRegistrado?.estadoPatrimonial === 'ACTIVO'
          ? bienRegistrado
          : null;
        const component = (
          await r.query(
            "SELECT u.unidad_componente_id unidadId,c.componente_accesorio_id componenteId,u.estado FROM stock.unidad_componente u INNER JOIN stock.componente_accesorio c ON c.componente_accesorio_id=u.componente_accesorio_id WHERE u.codigo=@0 AND u.estado<>'DE_BAJA' AND c.estado='ACTIVO' AND c.modalidad='INDIVIDUAL'",
            [code],
          )
        )[0];
        if (bienRegistrado && !bien)
          throw new UnprocessableEntityException(
            `El bien ${code} no puede entregarse: validación ${bienRegistrado.estadoValidacion}, estado patrimonial ${bienRegistrado.estadoPatrimonial}.`,
          );
        if (Boolean(bien) === Boolean(component))
          throw new UnprocessableEntityException(
            `El código patrimonial ${code} no identifica de forma única un bien o componente individual disponible.`,
          );
        const detail = (
          await r.query(
            'INSERT acta.detalle_acta_entrega(acta_entrega_id,secuencia) OUTPUT inserted.detalle_acta_entrega_id id VALUES(@0,@1)',
            [header.id, index + 1],
          )
        )[0];
        if (bien)
          await r.query(
            'INSERT acta.detalle_acta_bien(detalle_acta_entrega_id,bien_tecnologico_id,condicion_snapshot) VALUES(@0,@1,@2)',
            [detail.id, bien.bienId, bien.condicion],
          );
        else
          await r.query(
            'INSERT acta.detalle_acta_componente(detalle_acta_entrega_id,componente_accesorio_id,unidad_componente_id,cantidad,estado_entrega) VALUES(@0,@1,@2,1,@3)',
            [detail.id, component.componenteId, component.unidadId, component.estado],
          );
      }
      return { actaEntregaId: header.id };
    });
  }
  async entregadoresDisponibles() {
    return this.db.query(
      `SELECT DISTINCT p.persona_id personaId,CONCAT(p.apellidos,', ',p.nombres) nombre,ht.codigo_turno codigoTurno
       FROM seg.cuenta_usuario c
       INNER JOIN org.persona p ON p.persona_id=c.persona_id AND p.estado='ACTIVO'
       INNER JOIN seg.asignacion_rol_cuenta arc ON arc.cuenta_usuario_id=c.cuenta_usuario_id
         AND arc.vigente_desde<=SYSUTCDATETIME() AND (arc.vigente_hasta IS NULL OR arc.vigente_hasta>SYSUTCDATETIME())
       INNER JOIN seg.rol_sistema rol ON rol.rol_sistema_id=arc.rol_sistema_id
         AND rol.codigo IN('ingeniero.tecnico','informatico') AND rol.estado='ACTIVO'
       INNER JOIN cfg.horario_mensual_persona hmp ON hmp.persona_id=p.persona_id
       INNER JOIN cfg.horario_mensual hm ON hm.horario_mensual_id=hmp.horario_mensual_id
       INNER JOIN cfg.horario_turno_persona ht ON ht.horario_mensual_persona_id=hmp.horario_mensual_persona_id
       WHERE c.estado='ACTIVA' AND hm.anio=YEAR(DATEADD(hour,-5,SYSUTCDATETIME()))
         AND hm.mes=MONTH(DATEADD(hour,-5,SYSUTCDATETIME()))
         AND ht.fecha=CONVERT(date,DATEADD(hour,-5,SYSUTCDATETIME())) AND ht.codigo_turno<>'VAC'
       ORDER BY nombre`,
    );
  }
  private async esAdministrador(r: any, cuentaId: number): Promise<boolean> {
    return Boolean((await r.query(
      `SELECT 1 existe FROM seg.asignacion_rol_cuenta arc
       INNER JOIN seg.rol_sistema rol ON rol.rol_sistema_id=arc.rol_sistema_id
       WHERE arc.cuenta_usuario_id=@0 AND rol.codigo='administrador' AND rol.estado='ACTIVO'
         AND arc.vigente_desde<=SYSUTCDATETIME() AND (arc.vigente_hasta IS NULL OR arc.vigente_hasta>SYSUTCDATETIME())`,
      [cuentaId],
    ))[0]);
  }
  private async obtenerCuentaEntregadora(r: any, personaId: number): Promise<number> {
    const cuenta = (await r.query(
      `SELECT cuenta_usuario_id cuentaId FROM seg.cuenta_usuario
       WHERE persona_id=@0 AND estado='ACTIVA'`,
      [personaId],
    ))[0];
    if (!cuenta) throw new UnprocessableEntityException('El especialista seleccionado no tiene una cuenta activa.');
    return Number(cuenta.cuentaId);
  }
  crearResponsablePrueba(unidadId: number) {
    return this.db.transaction(async (r) => {
      const unit = (
        await r.query(
          "SELECT unidad_organizacional_id id,nombre_oficial nombre FROM org.unidad_organizacional WHERE unidad_organizacional_id=@0 AND estado='ACTIVA'",
          [unidadId],
        )
      )[0];
      if (!unit) throw new UnprocessableEntityException('La unidad destino no está activa.');
      const names = `DEMO ACTA ${unidadId}`;
      let person = (
        await r.query('SELECT persona_id id FROM org.persona WHERE nombres=@0 AND apellidos=@1', [
          names,
          'RESPONSABLE RECEPTOR',
        ])
      )[0];
      if (!person)
        person = (
          await r.query(
            "INSERT org.persona(nombres,apellidos,estado,observaciones) OUTPUT inserted.persona_id id VALUES(@0,@1,'ACTIVO',N'Dato ficticio para pruebas de Acta de Entrega')",
            [names, 'RESPONSABLE RECEPTOR'],
          )
        )[0];
      const assignment = (
        await r.query(
          'SELECT asignacion_organizacional_persona_id id FROM org.asignacion_organizacional_persona WHERE persona_id=@0 AND vigente_hasta IS NULL',
          [person.id],
        )
      )[0];
      if (!assignment)
        await r.query(
          "INSERT org.asignacion_organizacional_persona(persona_id,unidad_organizacional_id,cargo_referencia,vigente_desde,observaciones) VALUES(@0,@1,N'Responsable receptor de prueba',SYSUTCDATETIME(),N'Dato ficticio para pruebas de Acta de Entrega')",
          [person.id, unidadId],
        );
      return {
        personaId: person.id,
        nombre: `${names} RESPONSABLE RECEPTOR`,
        unidadNombre: unit.nombre,
      };
    });
  }
  agregarBien(_cuentaId: number, id: number, bienId: number) {
    return this.db.transaction(async (r) => {
      const bien = (
        await r.query(
          'SELECT condicion,estado_validacion ev,estado_patrimonial ep FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@0',
          [bienId],
        )
      )[0];
      if (!bien || bien.ev !== 'VALIDADO' || bien.ep === 'BAJA_RECOMENDADA')
        throw new UnprocessableEntityException('El bien no es elegible para el acta.');
      const next = (
        await r.query(
          'SELECT ISNULL(MAX(secuencia),0)+1 n FROM acta.detalle_acta_entrega WITH(UPDLOCK,HOLDLOCK) WHERE acta_entrega_id=@0',
          [id],
        )
      )[0].n;
      const detail = (
        await r.query(
          'INSERT acta.detalle_acta_entrega(acta_entrega_id,secuencia) OUTPUT inserted.detalle_acta_entrega_id id VALUES(@0,@1)',
          [id, next],
        )
      )[0];
      await r.query(
        'INSERT acta.detalle_acta_bien(detalle_acta_entrega_id,bien_tecnologico_id,condicion_snapshot) VALUES(@0,@1,@2)',
        [detail.id, bienId, bien.condicion],
      );
      return { detalleActaEntregaId: detail.id };
    });
  }
  preparar(id: number) {
    return this.db.transaction(async (r) => {
      const acta = (await r.query(
        `SELECT estado FROM acta.acta_entrega WITH(UPDLOCK,HOLDLOCK) WHERE acta_entrega_id=@0`,
        [id],
      ))[0];
      if (!acta) throw new NotFoundException('Acta de entrega no encontrada.');
      if (acta.estado === 'FORMALIZADA')
        throw new ConflictException('El Acta ya fue formalizada y no puede volver a preparación.');
      const count = (
        await r.query('SELECT COUNT(*) n FROM acta.detalle_acta_entrega WHERE acta_entrega_id=@0', [
          id,
        ])
      )[0].n;
      if (!count) throw new BadRequestException('El acta no tiene ítems.');
      await r.query(
        "UPDATE acta.acta_entrega SET estado='PREPARADA' WHERE acta_entrega_id=@0 AND estado='BORRADOR'",
        [id],
      );
      return { actaEntregaId: id, estado: 'PREPARADA' };
    });
  }
  async pendientesEntrega(cuentaId: number) {
    return this.pendientesFirma(cuentaId, 'ENTREGADOR');
  }
  async pendientesRecepcion(cuentaId: number) {
    return this.pendientesFirma(cuentaId, 'RECEPTOR');
  }
  private pendientesFirma(cuentaId: number, paso: PasoFirmaActa) {
    const condicion = paso === 'ENTREGADOR'
      ? 'a.cuenta_entregadora_id=@0'
      : 'receptor.cuenta_usuario_id=@0';
    return this.db.query(
      `SELECT a.acta_entrega_id actaEntregaId,a.fecha_entrega fechaEntrega,a.unidad_destino_id unidadDestinoId,u.nombre_oficial unidadNombre,a.ubicacion_destino_id ubicacionDestinoId,l.nombre ubicacionNombre,a.estado,a.observaciones,COUNT(d.detalle_acta_entrega_id) cantidadBienes,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM acta.firma_acta_entrega f WHERE f.acta_entrega_id=a.acta_entrega_id AND f.paso='ENTREGADOR') THEN 1 ELSE 0 END AS bit) firmaEntregador,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM acta.firma_acta_entrega f WHERE f.acta_entrega_id=a.acta_entrega_id AND f.paso='RECEPTOR') THEN 1 ELSE 0 END AS bit) firmaReceptor
       FROM acta.acta_entrega a
       INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=a.unidad_destino_id
       INNER JOIN org.ubicacion_fisica l ON l.ubicacion_fisica_id=a.ubicacion_destino_id
       INNER JOIN seg.cuenta_usuario receptor ON receptor.persona_id=a.receptor_persona_id AND receptor.estado='ACTIVA'
       LEFT JOIN acta.detalle_acta_entrega d ON d.acta_entrega_id=a.acta_entrega_id
       WHERE ${condicion} AND a.estado='PREPARADA'
       AND NOT EXISTS(SELECT 1 FROM acta.firma_acta_entrega f WHERE f.acta_entrega_id=a.acta_entrega_id AND f.paso=@1)
       GROUP BY a.acta_entrega_id,a.fecha_entrega,a.unidad_destino_id,u.nombre_oficial,a.ubicacion_destino_id,l.nombre,a.estado,a.observaciones
       ORDER BY a.fecha_entrega DESC,a.acta_entrega_id DESC`,
      [cuentaId, paso],
    );
  }
  async firmarSimulado(cuentaId: number, id: number, paso: PasoFirmaActa, firmaDataUrl?: string) {
    if (process.env.NODE_ENV !== 'development' && process.env.NODE_ENV !== 'test')
      throw new ConflictException('La firma simulada solo está disponible en desarrollo.');
    if (!firmaDataUrl?.startsWith('data:image/png;base64,'))
      throw new UnprocessableEntityException('Dibuje la firma antes de confirmar.');
    return this.db.transaction(async (r) => {
      const acta = (await r.query(
        `SELECT a.acta_entrega_id actaEntregaId,a.estado,a.fecha_entrega fechaEntrega,a.cuenta_entregadora_id cuentaEntregadoraId,
                a.receptor_persona_id receptorPersonaId,a.unidad_destino_id unidadDestinoId,a.ubicacion_destino_id ubicacionDestinoId,a.observaciones
         FROM acta.acta_entrega a WITH(UPDLOCK,HOLDLOCK) WHERE a.acta_entrega_id=@0`, [id],
      ))[0];
      if (!acta) throw new NotFoundException('Acta de entrega no encontrada.');
      if (acta.estado !== 'PREPARADA')
        throw new ConflictException('El Acta debe estar preparada antes de registrar firmas.');
      const firmas = await r.query(
        `SELECT paso,cuenta_firmante_id cuentaFirmanteId FROM acta.firma_acta_entrega WITH(UPDLOCK,HOLDLOCK) WHERE acta_entrega_id=@0`,
        [id],
      );
      if (firmas.some((firma: { paso: string }) => firma.paso === paso))
        throw new ConflictException('Esta firma ya fue registrada.');
      if (paso === 'ENTREGADOR') await this.validarEntregadorEnTurno(r, cuentaId, acta);
      else await this.validarReceptor(r, cuentaId, acta);
      if (firmas.some((firma: { cuentaFirmanteId: number }) => Number(firma.cuentaFirmanteId) === cuentaId))
        throw new UnprocessableEntityException('La entrega y la recepción deben ser firmadas por cuentas distintas.');
      await r.query(
        `INSERT acta.firma_acta_entrega(acta_entrega_id,paso,cuenta_firmante_id,firma_data_url)
         VALUES(@0,@1,@2,@3)`,
        [id, paso, cuentaId, firmaDataUrl],
      );
      const firmaFinal = firmas.length === 1;
      if (firmaFinal) await this.formalizar(r, acta);
      await this.auditar(r, cuentaId, id, paso === 'ENTREGADOR' ? 'FIRMAR_ACTA_ENTREGADOR' : 'FIRMAR_ACTA_RECEPTOR',
        firmaFinal ? 'Firma registrada y Acta formalizada.' : 'Firma registrada; queda pendiente el otro participante.');
      return { actaEntregaId: id, paso, formalizada: firmaFinal, estado: firmaFinal ? 'FORMALIZADA' : 'PREPARADA' };
    });
  }
  private async validarEntregadorEnTurno(r: any, cuentaId: number, acta: any) {
    if (Number(acta.cuentaEntregadoraId) !== cuentaId)
      throw new ForbiddenException('Solo el especialista consignado como entregador puede firmar este Acta.');
    await this.validarEspecialistaEnTurno(r, cuentaId, acta.fechaEntrega);
  }
  private async validarEspecialistaEnTurno(r: any, cuentaId: number, fecha: Date) {
    const turno = (await r.query(
      `SELECT TOP 1 ht.codigo_turno codigoTurno
       FROM seg.cuenta_usuario c
       INNER JOIN seg.asignacion_rol_cuenta arc ON arc.cuenta_usuario_id=c.cuenta_usuario_id
         AND arc.vigente_desde<=SYSUTCDATETIME() AND (arc.vigente_hasta IS NULL OR arc.vigente_hasta>SYSUTCDATETIME())
       INNER JOIN seg.rol_sistema rol ON rol.rol_sistema_id=arc.rol_sistema_id
         AND rol.codigo IN('ingeniero.tecnico','informatico') AND rol.estado='ACTIVO'
       INNER JOIN cfg.horario_mensual_persona hmp ON hmp.persona_id=c.persona_id
       INNER JOIN cfg.horario_mensual hm ON hm.horario_mensual_id=hmp.horario_mensual_id
       INNER JOIN cfg.horario_turno_persona ht ON ht.horario_mensual_persona_id=hmp.horario_mensual_persona_id
       WHERE c.cuenta_usuario_id=@0
         AND hm.anio=YEAR(DATEADD(hour,-5,@1)) AND hm.mes=MONTH(DATEADD(hour,-5,@1))
         AND ht.fecha=CONVERT(date,DATEADD(hour,-5,@1)) AND ht.codigo_turno<>'VAC'`,
      [cuentaId, fecha],
    ))[0];
    if (!turno)
      throw new ForbiddenException('El entregador debe ser Especialista/Informático y tener un turno de Informática registrado para la fecha del Acta.');
  }
  private async validarReceptor(r: any, cuentaId: number, acta: any) {
    const receptor = (await r.query(
      `SELECT 1 existe FROM seg.cuenta_usuario WHERE cuenta_usuario_id=@0 AND persona_id=@1 AND estado='ACTIVA'`,
      [cuentaId, acta.receptorPersonaId],
    ))[0];
    if (!receptor)
      throw new ForbiddenException('Solo el empleado consignado como receptor puede firmar la recepción.');
  }
  private async formalizar(r: any, acta: any) {
    const fecha = new Date();
    const unidad = (await r.query(
      `SELECT estado FROM org.unidad_organizacional WITH(UPDLOCK,HOLDLOCK) WHERE unidad_organizacional_id=@0`,
      [acta.unidadDestinoId],
    ))[0];
    const ubicacion = (await r.query(
      `SELECT estado FROM org.ubicacion_fisica WITH(UPDLOCK,HOLDLOCK) WHERE ubicacion_fisica_id=@0`,
      [acta.ubicacionDestinoId],
    ))[0];
    if (!unidad || unidad.estado !== 'ACTIVA' || !ubicacion || ubicacion.estado !== 'ACTIVA')
      throw new UnprocessableEntityException('La unidad y ubicación destino deben estar activas al formalizar.');
    const receptorEnUnidad = (await r.query(
      `SELECT 1 existe FROM org.asignacion_organizacional_persona
       WHERE persona_id=@0 AND unidad_organizacional_id=@1 AND vigente_desde<=@2
       AND (vigente_hasta IS NULL OR vigente_hasta>@2)`,
      [acta.receptorPersonaId, acta.unidadDestinoId, fecha],
    ))[0];
    if (!receptorEnUnidad)
      throw new UnprocessableEntityException('El receptor ya no pertenece a la unidad destino.');
    const bienes = await r.query(
      `SELECT db.bien_tecnologico_id bienId
       FROM acta.detalle_acta_entrega d
       INNER JOIN acta.detalle_acta_bien db ON db.detalle_acta_entrega_id=d.detalle_acta_entrega_id
       INNER JOIN inv.bien_tecnologico b WITH(UPDLOCK,HOLDLOCK) ON b.bien_tecnologico_id=db.bien_tecnologico_id
       WHERE d.acta_entrega_id=@0 AND b.estado_validacion='VALIDADO' AND b.estado_patrimonial='ACTIVO'`, [acta.actaEntregaId],
    );
    const cantidadBienes = (await r.query(`SELECT COUNT(*) cantidad FROM acta.detalle_acta_bien db INNER JOIN acta.detalle_acta_entrega d ON d.detalle_acta_entrega_id=db.detalle_acta_entrega_id WHERE d.acta_entrega_id=@0`, [acta.actaEntregaId]))[0].cantidad;
    if (Number(cantidadBienes) !== bienes.length)
      throw new UnprocessableEntityException('Uno o más bienes dejaron de ser elegibles para la entrega.');
    for (const bien of bienes) await this.formalizarBien(r, acta, Number(bien.bienId), fecha);
    const componentes = await r.query(
      `SELECT dc.componente_accesorio_id componenteId,dc.unidad_componente_id unidadId,dc.cantidad
       FROM acta.detalle_acta_entrega d INNER JOIN acta.detalle_acta_componente dc ON dc.detalle_acta_entrega_id=d.detalle_acta_entrega_id
       WHERE d.acta_entrega_id=@0`, [acta.actaEntregaId],
    );
    for (const componente of componentes) await this.formalizarComponente(r, acta, componente, fecha);
    await r.query(`UPDATE acta.acta_entrega SET estado='FORMALIZADA' WHERE acta_entrega_id=@0 AND estado='PREPARADA'`, [acta.actaEntregaId]);
  }
  private async formalizarBien(r: any, acta: any, bienId: number, fecha: Date) {
    const asignaciones = await r.query(
      `SELECT asignacion_bien_id asignacionId,row_version rowVersion FROM inv.asignacion_bien WITH(UPDLOCK,HOLDLOCK,INDEX(ix_asignacion_bien_bien_desde)) WHERE bien_tecnologico_id=@0 AND vigente_hasta IS NULL`, [bienId],
    );
    const movimientos = await r.query(
      `SELECT TOP 1 secuencia,unidad_destino_id unidadDestinoId,ubicacion_destino_id ubicacionDestinoId
       FROM inv.movimiento_bien WITH(UPDLOCK,HOLDLOCK,INDEX(ix_movimiento_bien_bien_secuencia_desc)) WHERE bien_tecnologico_id=@0 ORDER BY secuencia DESC`, [bienId],
    );
    const activa = asignaciones[0];
    const ultimo = movimientos[0];
    if (activa) await r.query(`UPDATE inv.asignacion_bien SET vigente_hasta=@1 WHERE asignacion_bien_id=@0 AND row_version=@2 AND vigente_hasta IS NULL`, [activa.asignacionId, fecha, activa.rowVersion]);
    await r.query(
      `INSERT inv.asignacion_bien(bien_tecnologico_id,modalidad,unidad_organizacional_id,persona_id,vigente_desde,observaciones)
       VALUES(@0,'INDIVIDUAL',@1,@2,@3,@4)`,
      [bienId, acta.unidadDestinoId, acta.receptorPersonaId, fecha, `Acta de Entrega N.º ${acta.actaEntregaId}`],
    );
    const esInicial = !ultimo;
    await r.query(
      `INSERT inv.movimiento_bien(bien_tecnologico_id,secuencia,tipo_movimiento,fecha_efectiva,unidad_origen_id,ubicacion_origen_id,unidad_destino_id,ubicacion_destino_id,motivo,observaciones)
       VALUES(@0,@1,@2,@3,@4,@5,@6,@7,@8,@9)`,
      [bienId, esInicial ? 1 : Number(ultimo.secuencia) + 1, esInicial ? 'REGULARIZACION_INICIAL' : (activa ? 'REASIGNACION' : 'ENTREGA'), fecha,
       esInicial ? null : ultimo.unidadDestinoId, esInicial ? null : ultimo.ubicacionDestinoId,
       acta.unidadDestinoId, acta.ubicacionDestinoId, `Acta de Entrega N.º ${acta.actaEntregaId}`, acta.observaciones ?? null],
    );
  }
  private async formalizarComponente(r: any, acta: any, componente: any, fecha: Date) {
    if (!componente.unidadId || Number(componente.cantidad) !== 1)
      throw new UnprocessableEntityException('Solo pueden formalizarse componentes individuales identificados en el Acta.');
    const ultimo = (await r.query(
      `SELECT TOP 1 tipo,ubicacion_destino_id ubicacionDestinoId
       FROM stock.movimiento_componente WITH(UPDLOCK,HOLDLOCK)
       WHERE unidad_componente_id=@0 AND estado='EFECTIVO' ORDER BY fecha_efectiva DESC,movimiento_componente_id DESC`, [componente.unidadId],
    ))[0];
    if (!ultimo?.ubicacionDestinoId)
      throw new UnprocessableEntityException('No se puede determinar el origen del componente a entregar.');
    await r.query(
      `INSERT stock.movimiento_componente(componente_accesorio_id,unidad_componente_id,tipo,cantidad,ubicacion_origen_id,fecha_efectiva,procedencia,motivo,observaciones)
       VALUES(@0,@1,'ENTREGA',1,@2,@3,@4,@5,@6)`,
      [componente.componenteId, componente.unidadId, ultimo.ubicacionDestinoId, fecha, `Acta de Entrega N.º ${acta.actaEntregaId}`, `Entrega por Acta N.º ${acta.actaEntregaId}`, acta.observaciones ?? null],
    );
  }
  private auditar(r: any, cuentaId: number, actaId: number, accion: string, detalle: string) {
    return r.query(
      `INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle)
       VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'ACTAS_ENTREGA',@1,'ActaEntrega',CONVERT(NVARCHAR(200),@2),'EXITO',@3)`,
      [cuentaId, accion, actaId, detalle],
    );
  }
  async pdfProvisional(id: number) {
    const header = (
      await this.db.query(
        `SELECT a.fecha_entrega fechaEntrega,a.observaciones,a.estado,u.nombre_oficial unidadNombre,l.nombre ubicacionNombre,
         CONCAT(r.nombres,' ',r.apellidos) receptorNombre,CONCAT(e.nombres,' ',e.apellidos) entregadorNombre,
         CAST(CASE WHEN fe.firma_acta_entrega_id IS NULL THEN 0 ELSE 1 END AS bit) firmaEntregador,
         CAST(CASE WHEN fr.firma_acta_entrega_id IS NULL THEN 0 ELSE 1 END AS bit) firmaReceptor
         FROM acta.acta_entrega a
         INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=a.unidad_destino_id
         INNER JOIN org.ubicacion_fisica l ON l.ubicacion_fisica_id=a.ubicacion_destino_id
         LEFT JOIN org.persona r ON r.persona_id=a.receptor_persona_id
         INNER JOIN seg.cuenta_usuario cu ON cu.cuenta_usuario_id=a.cuenta_entregadora_id
         INNER JOIN org.persona e ON e.persona_id=cu.persona_id
         LEFT JOIN acta.firma_acta_entrega fe ON fe.acta_entrega_id=a.acta_entrega_id AND fe.paso='ENTREGADOR'
         LEFT JOIN acta.firma_acta_entrega fr ON fr.acta_entrega_id=a.acta_entrega_id AND fr.paso='RECEPTOR'
         WHERE a.acta_entrega_id=@0`,
        [id],
      )
    )[0] as Record<string, unknown> | undefined;
    if (!header) throw new NotFoundException('Acta de entrega no encontrada.');
    // `EXISTS` is a reserved keyword in SQL Server.  Using it as an unquoted
    // alias made the provisional PDF fail with error 156 even though the acta
    // had been created correctly.
    const componentDetails = (
      await this.db.query<{ tableExists: number }>(
        "SELECT OBJECT_ID(N'acta.detalle_acta_componente', N'U') AS tableExists",
      )
    )[0]?.tableExists;
    const items = componentDetails
      ? await this.db.query(
          `SELECT d.secuencia,COALESCE(m.nombre,cm.nombre) marca,COALESCE(b.color,color.valor_texto) color,COALESCE(mo.denominacion,cmo.denominacion,c.denominacion) modelo,c.denominacion descripcion,COALESCE(pat.valor,uc.codigo) codigoPatrimonial,COALESCE(ser.valor,uc.serie) serie,COALESCE(b.estado_tecnico,dc.estado_entrega) estadoTecnico FROM acta.detalle_acta_entrega d LEFT JOIN acta.detalle_acta_bien db ON db.detalle_acta_entrega_id=d.detalle_acta_entrega_id LEFT JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=db.bien_tecnologico_id LEFT JOIN inv.marca m ON m.marca_id=b.marca_id LEFT JOIN inv.modelo_tecnologico mo ON mo.modelo_tecnologico_id=b.modelo_tecnologico_id LEFT JOIN acta.detalle_acta_componente dc ON dc.detalle_acta_entrega_id=d.detalle_acta_entrega_id LEFT JOIN stock.componente_accesorio c ON c.componente_accesorio_id=dc.componente_accesorio_id LEFT JOIN stock.unidad_componente uc ON uc.unidad_componente_id=dc.unidad_componente_id LEFT JOIN inv.marca cm ON cm.marca_id=c.marca_id LEFT JOIN inv.modelo_tecnologico cmo ON cmo.modelo_tecnologico_id=c.modelo_tecnologico_id OUTER APPLY(SELECT TOP 1 v.valor_texto FROM stock.valor_caracteristica_componente v INNER JOIN inv.caracteristica_tecnica ct ON ct.caracteristica_tecnica_id=v.caracteristica_tecnica_id WHERE v.componente_accesorio_id=c.componente_accesorio_id AND ct.codigo='COLOR') color OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo LIKE '%PATRIMONIAL%') pat OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo='SERIE') ser WHERE d.acta_entrega_id=@0 ORDER BY d.secuencia`,
          [id],
        )
      : await this.db.query(
          `SELECT d.secuencia,m.nombre marca,b.color,mo.denominacion modelo,pat.valor codigoPatrimonial,ser.valor serie,b.estado_tecnico estadoTecnico FROM acta.detalle_acta_entrega d INNER JOIN acta.detalle_acta_bien db ON db.detalle_acta_entrega_id=d.detalle_acta_entrega_id INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=db.bien_tecnologico_id LEFT JOIN inv.marca m ON m.marca_id=b.marca_id LEFT JOIN inv.modelo_tecnologico mo ON mo.modelo_tecnologico_id=b.modelo_tecnologico_id OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo LIKE '%PATRIMONIAL%') pat OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo='SERIE') ser WHERE d.acta_entrega_id=@0 ORDER BY d.secuencia`,
          [id],
        );
    return this.pdf.generar({ ...header, items });
  }

  async pdfParaFirma(cuentaId: number, id: number) {
    const participante = (
      await this.db.query(
        `SELECT 1 existe
         FROM acta.acta_entrega a
         LEFT JOIN seg.cuenta_usuario receptor
           ON receptor.persona_id=a.receptor_persona_id AND receptor.estado='ACTIVA'
         WHERE a.acta_entrega_id=@0
           AND (a.cuenta_entregadora_id=@1 OR receptor.cuenta_usuario_id=@1)`,
        [id, cuentaId],
      )
    )[0];
    if (!participante)
      throw new ForbiddenException('Solo los participantes consignados pueden consultar el Acta para firmarla.');
    return this.pdfProvisional(id);
  }
}
