import { BadRequestException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { PdfActaEntregaGenerator } from '../infrastructure/pdf-acta-entrega.generator';

type CrearActaInput = { unidadDestinoId: number; ubicacionDestinoId: number; receptorPersonaId: number; observaciones?: string; items: { codigoPatrimonial: string }[] };

@Injectable()
export class ActasEntregaService {
  constructor(private readonly db: DatabaseService, private readonly pdf: PdfActaEntregaGenerator) {}
  listar() {
    return this.db.query(`SELECT a.acta_entrega_id actaEntregaId,a.fecha_entrega fechaEntrega,a.unidad_destino_id unidadDestinoId,u.nombre_oficial unidadNombre,a.ubicacion_destino_id ubicacionDestinoId,l.nombre ubicacionNombre,a.estado,a.observaciones,COUNT(d.detalle_acta_entrega_id) cantidadBienes FROM acta.acta_entrega a INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=a.unidad_destino_id INNER JOIN org.ubicacion_fisica l ON l.ubicacion_fisica_id=a.ubicacion_destino_id LEFT JOIN acta.detalle_acta_entrega d ON d.acta_entrega_id=a.acta_entrega_id GROUP BY a.acta_entrega_id,a.fecha_entrega,a.unidad_destino_id,u.nombre_oficial,a.ubicacion_destino_id,l.nombre,a.estado,a.observaciones ORDER BY a.acta_entrega_id DESC`);
  }
  crear(cuentaId: number, input: CrearActaInput) {
    return this.db.transaction(async (r) => {
      const codes = input.items.map((item) => item.codigoPatrimonial.trim());
      if (!codes.length || codes.some((code) => !code) || new Set(codes).size !== codes.length)
        throw new BadRequestException('Registre al menos un código patrimonial distinto por ítem.');
      const receiver = (await r.query("SELECT persona_id FROM org.persona WHERE persona_id=@0 AND estado='ACTIVO'", [input.receptorPersonaId]))[0];
      if (!receiver) throw new UnprocessableEntityException('La persona responsable no está activa.');
      const header = (await r.query('INSERT acta.acta_entrega(fecha_entrega,cuenta_entregadora_id,receptor_persona_id,unidad_destino_id,ubicacion_destino_id,observaciones) OUTPUT inserted.acta_entrega_id id VALUES(SYSUTCDATETIME(),@0,@1,@2,@3,@4)', [cuentaId,input.receptorPersonaId,input.unidadDestinoId,input.ubicacionDestinoId,input.observaciones?.trim() || null]))[0];
      for (let index = 0; index < codes.length; index++) {
        const code = codes[index];
        const bien = (await r.query(`SELECT b.bien_tecnologico_id bienId,b.condicion FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=i.bien_tecnologico_id WHERE i.vigente_hasta IS NULL AND t.codigo LIKE '%PATRIMONIAL%' AND i.valor=@0 AND b.estado_validacion='VALIDADO' AND b.estado_patrimonial='ACTIVO'`, [code]))[0];
        const component = (await r.query("SELECT u.unidad_componente_id unidadId,c.componente_accesorio_id componenteId,u.estado FROM stock.unidad_componente u INNER JOIN stock.componente_accesorio c ON c.componente_accesorio_id=u.componente_accesorio_id WHERE u.codigo=@0 AND u.estado<>'DE_BAJA' AND c.estado='ACTIVO' AND c.modalidad='INDIVIDUAL'", [code]))[0];
        if (Boolean(bien) === Boolean(component)) throw new UnprocessableEntityException(`El código patrimonial ${code} no identifica de forma única un bien o componente individual disponible.`);
        const detail = (await r.query('INSERT acta.detalle_acta_entrega(acta_entrega_id,secuencia) OUTPUT inserted.detalle_acta_entrega_id id VALUES(@0,@1)', [header.id,index + 1]))[0];
        if (bien) await r.query('INSERT acta.detalle_acta_bien(detalle_acta_entrega_id,bien_tecnologico_id,condicion_snapshot) VALUES(@0,@1,@2)', [detail.id,bien.bienId,bien.condicion]);
        else await r.query('INSERT acta.detalle_acta_componente(detalle_acta_entrega_id,componente_accesorio_id,unidad_componente_id,cantidad,estado_entrega) VALUES(@0,@1,@2,1,@3)', [detail.id,component.componenteId,component.unidadId,component.estado]);
      }
      return { actaEntregaId: header.id };
    });
  }
  crearResponsablePrueba(unidadId: number) {
    return this.db.transaction(async (r) => {
      const unit = (await r.query("SELECT unidad_organizacional_id id,nombre_oficial nombre FROM org.unidad_organizacional WHERE unidad_organizacional_id=@0 AND estado='ACTIVA'", [unidadId]))[0];
      if (!unit) throw new UnprocessableEntityException('La unidad destino no está activa.');
      const names = `DEMO ACTA ${unidadId}`;
      let person = (await r.query('SELECT persona_id id FROM org.persona WHERE nombres=@0 AND apellidos=@1', [names, 'RESPONSABLE RECEPTOR']))[0];
      if (!person) person = (await r.query("INSERT org.persona(nombres,apellidos,estado,observaciones) OUTPUT inserted.persona_id id VALUES(@0,@1,'ACTIVO',N'Dato ficticio para pruebas de Acta de Entrega')", [names, 'RESPONSABLE RECEPTOR']))[0];
      const assignment = (await r.query('SELECT asignacion_organizacional_persona_id id FROM org.asignacion_organizacional_persona WHERE persona_id=@0 AND vigente_hasta IS NULL', [person.id]))[0];
      if (!assignment) await r.query("INSERT org.asignacion_organizacional_persona(persona_id,unidad_organizacional_id,cargo_referencia,vigente_desde,observaciones) VALUES(@0,@1,N'Responsable receptor de prueba',SYSUTCDATETIME(),N'Dato ficticio para pruebas de Acta de Entrega')", [person.id, unidadId]);
      return { personaId: person.id, nombre: `${names} RESPONSABLE RECEPTOR`, unidadNombre: unit.nombre };
    });
  }
  agregarBien(_cuentaId: number, id: number, bienId: number) {
    return this.db.transaction(async (r) => {
      const bien = (await r.query("SELECT condicion,estado_validacion ev,estado_patrimonial ep FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@0", [bienId]))[0];
      if (!bien || bien.ev !== 'VALIDADO' || bien.ep === 'BAJA_RECOMENDADA') throw new UnprocessableEntityException('El bien no es elegible para el acta.');
      const next = (await r.query('SELECT ISNULL(MAX(secuencia),0)+1 n FROM acta.detalle_acta_entrega WITH(UPDLOCK,HOLDLOCK) WHERE acta_entrega_id=@0', [id]))[0].n;
      const detail = (await r.query('INSERT acta.detalle_acta_entrega(acta_entrega_id,secuencia) OUTPUT inserted.detalle_acta_entrega_id id VALUES(@0,@1)', [id,next]))[0];
      await r.query('INSERT acta.detalle_acta_bien(detalle_acta_entrega_id,bien_tecnologico_id,condicion_snapshot) VALUES(@0,@1,@2)', [detail.id,bienId,bien.condicion]);
      return { detalleActaEntregaId: detail.id };
    });
  }
  preparar(id: number) {
    return this.db.transaction(async (r) => {
      const count = (await r.query('SELECT COUNT(*) n FROM acta.detalle_acta_entrega WHERE acta_entrega_id=@0', [id]))[0].n;
      if (!count) throw new BadRequestException('El acta no tiene ítems.');
      await r.query("UPDATE acta.acta_entrega SET estado='PREPARADA' WHERE acta_entrega_id=@0 AND estado='BORRADOR'", [id]);
      return { actaEntregaId: id, estado: 'PREPARADA' };
    });
  }
  async pdfProvisional(id: number) {
    const header = (await this.db.query(`SELECT a.fecha_entrega fechaEntrega,a.observaciones,u.nombre_oficial unidadNombre,l.nombre ubicacionNombre,CONCAT(r.nombres,' ',r.apellidos) receptorNombre,CONCAT(e.nombres,' ',e.apellidos) entregadorNombre FROM acta.acta_entrega a INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=a.unidad_destino_id INNER JOIN org.ubicacion_fisica l ON l.ubicacion_fisica_id=a.ubicacion_destino_id LEFT JOIN org.persona r ON r.persona_id=a.receptor_persona_id INNER JOIN seg.cuenta_usuario cu ON cu.cuenta_usuario_id=a.cuenta_entregadora_id INNER JOIN org.persona e ON e.persona_id=cu.persona_id WHERE a.acta_entrega_id=@0`, [id]))[0] as Record<string, unknown> | undefined;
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
      ? await this.db.query(`SELECT d.secuencia,COALESCE(m.nombre,cm.nombre) marca,COALESCE(b.color,color.valor_texto) color,COALESCE(mo.denominacion,cmo.denominacion,c.denominacion) modelo,c.denominacion descripcion,COALESCE(pat.valor,uc.codigo) codigoPatrimonial,COALESCE(ser.valor,uc.serie) serie,COALESCE(b.estado_tecnico,dc.estado_entrega) estadoTecnico FROM acta.detalle_acta_entrega d LEFT JOIN acta.detalle_acta_bien db ON db.detalle_acta_entrega_id=d.detalle_acta_entrega_id LEFT JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=db.bien_tecnologico_id LEFT JOIN inv.marca m ON m.marca_id=b.marca_id LEFT JOIN inv.modelo_tecnologico mo ON mo.modelo_tecnologico_id=b.modelo_tecnologico_id LEFT JOIN acta.detalle_acta_componente dc ON dc.detalle_acta_entrega_id=d.detalle_acta_entrega_id LEFT JOIN stock.componente_accesorio c ON c.componente_accesorio_id=dc.componente_accesorio_id LEFT JOIN stock.unidad_componente uc ON uc.unidad_componente_id=dc.unidad_componente_id LEFT JOIN inv.marca cm ON cm.marca_id=c.marca_id LEFT JOIN inv.modelo_tecnologico cmo ON cmo.modelo_tecnologico_id=c.modelo_tecnologico_id OUTER APPLY(SELECT TOP 1 v.valor_texto FROM stock.valor_caracteristica_componente v INNER JOIN inv.caracteristica_tecnica ct ON ct.caracteristica_tecnica_id=v.caracteristica_tecnica_id WHERE v.componente_accesorio_id=c.componente_accesorio_id AND ct.codigo='COLOR') color OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo LIKE '%PATRIMONIAL%') pat OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo='SERIE') ser WHERE d.acta_entrega_id=@0 ORDER BY d.secuencia`, [id])
      : await this.db.query(`SELECT d.secuencia,m.nombre marca,b.color,mo.denominacion modelo,pat.valor codigoPatrimonial,ser.valor serie,b.estado_tecnico estadoTecnico FROM acta.detalle_acta_entrega d INNER JOIN acta.detalle_acta_bien db ON db.detalle_acta_entrega_id=d.detalle_acta_entrega_id INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=db.bien_tecnologico_id LEFT JOIN inv.marca m ON m.marca_id=b.marca_id LEFT JOIN inv.modelo_tecnologico mo ON mo.modelo_tecnologico_id=b.modelo_tecnologico_id OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo LIKE '%PATRIMONIAL%') pat OUTER APPLY(SELECT TOP 1 i.valor FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=b.bien_tecnologico_id AND i.vigente_hasta IS NULL AND t.codigo='SERIE') ser WHERE d.acta_entrega_id=@0 ORDER BY d.secuencia`, [id]);
    return this.pdf.generar({ ...header, items });
  }
}
