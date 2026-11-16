/* eslint-disable @typescript-eslint/no-explicit-any -- Servicio SQL pendiente de contratos de proyección específicos por recurso de Red. */
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
export class RedError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: 400 | 404 | 409 | 422,
  ) {
    super(message);
  }
}
type Runner = { query: (sql: string, params?: unknown[]) => Promise<any[]> };
type Listable = 'vlans' | 'subredes' | 'pools' | 'direcciones' | 'interfaces';
const ip = (value: string) => {
  const v = value.trim();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) {
    const a = v.split('.').map(Number);
    if (a.some((x) => x > 255))
      throw new RedError('RED_IP_INVALIDA', 'La dirección IPv4 no es válida.', 422);
    return Buffer.from([...Array(12).fill(0), ...a]);
  }
  const p = v.split(':');
  if (p.length < 3 || p.length > 8)
    throw new RedError('RED_IP_INVALIDA', 'La dirección IPv6 no es válida.', 422);
  const gap = p.indexOf('');
  let e = p.filter(Boolean);
  if (gap >= 0) e = [...e.slice(0, gap), ...Array(8 - e.length).fill('0'), ...e.slice(gap)];
  if (e.length !== 8 || e.some((x) => !/^[0-9a-f]{1,4}$/i.test(x)))
    throw new RedError('RED_IP_INVALIDA', 'La dirección IPv6 no es válida.', 422);
  const b = Buffer.alloc(16);
  e.forEach((x, i) => b.writeUInt16BE(parseInt(x, 16), i * 2));
  return b;
};
const mac = (v: string) => {
  const h = v.replace(/[:-]/g, '').toUpperCase();
  if (!/^[0-9A-F]{12}$/.test(h))
    throw new RedError('RED_MAC_INVALIDA', 'La MAC debe tener seis octetos hexadecimales.', 422);
  return Buffer.from(h, 'hex');
};
// mssql/TypeORM tipa Buffer como NVARCHAR; la conversión binaria es explícita y parametrizada.
const hex = (b: Buffer) => `0x${b.toString('hex')}`,
  ver = (b: Buffer) => Buffer.from(b).toString('base64url');
const ipText = (b: Buffer, f: string) =>
  f === 'IPV4'
    ? Array.from(b.subarray(12)).join('.')
    : Array.from({ length: 8 }, (_, i) => b.readUInt16BE(i * 2).toString(16)).join(':');
const belongs = (d: Buffer, n: Buffer, f: string, p: number) => {
  const s = f === 'IPV4' ? 12 : 0,
    l = f === 'IPV4' ? 32 : 128;
  if (p < 0 || p > l || (f === 'IPV4' && !d.subarray(0, 12).every((x) => x === 0))) return false;
  for (let i = 0; i < p; i++) {
    const j = s + Math.floor(i / 8),
      m = 1 << (7 - (i % 8));
    if ((d[j]! & m) !== (n[j]! & m)) return false;
  }
  return true;
};
@Injectable()
export class RedService {
  constructor(private readonly db: DatabaseService) {}
  private audit(r: Runner, a: number, x: string, t: string, id: number) {
    return r.query(
      "INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'RED',@1,@2,CONVERT(NVARCHAR(200),@3),'EXITO')",
      [a, x, t, id],
    );
  }
  async listar(t: Listable) {
    const q: any = {
      vlans:
        'SELECT vlan_id id,tag,nombre,descripcion,estado,observaciones,row_version rv FROM red.vlan ORDER BY tag',
      subredes:
        'SELECT s.subred_ip_id id,s.vlan_id vlanId,v.tag vlanTag,s.familia,s.direccion_red direccionRedRaw,s.prefijo,s.descripcion,s.estado,s.row_version rv FROM red.subred_ip s JOIN red.vlan v ON v.vlan_id=s.vlan_id ORDER BY v.tag,s.prefijo',
      pools:
        'SELECT pool_direccion_ip_id id,subred_ip_id subredIpId,nombre,CONVERT(VARCHAR(32),direccion_inicio,1) inicioHex,CONVERT(VARCHAR(32),direccion_fin,1) finHex,proposito,estado,row_version rv FROM red.pool_direccion_ip ORDER BY nombre',
      direcciones:
        'SELECT d.direccion_ip_id id,d.subred_ip_id subredIpId,d.pool_direccion_ip_id poolDireccionIpId,CONVERT(VARCHAR(32),d.direccion,1) direccionHex,d.proposito,d.es_asignable_bien esAsignableBien,d.estado_administrativo estadoAdministrativo,d.motivo,d.observaciones,d.row_version rv,CASE WHEN a.asignacion_red_id IS NULL THEN 1 ELSE 0 END disponible FROM red.direccion_ip d LEFT JOIN red.asignacion_red a ON a.direccion_ip_id=d.direccion_ip_id AND a.vigente_hasta IS NULL ORDER BY d.direccion_ip_id DESC',
      interfaces:
        'SELECT i.interfaz_red_bien_id id,i.bien_tecnologico_id bienId,b.descripcion_institucional bienDescripcion,i.tipo,i.nombre_referencia nombreReferencia,CONVERT(VARCHAR(12),i.mac_normalizada,2) macHex,i.vigente_desde vigenteDesde,i.vigente_hasta vigenteHasta,i.observaciones,i.row_version rv FROM red.interfaz_red_bien i JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=i.bien_tecnologico_id ORDER BY i.interfaz_red_bien_id DESC',
    };
    return (await this.db.query<any>(q[t])).map(({ rv, direccionRedRaw, ...x }: any) =>
      t === 'subredes'
        ? {
            ...x,
            direccionRed: ipText(Buffer.from(direccionRedRaw), x.familia),
            direccionRedHex: hex(Buffer.from(direccionRedRaw)),
            version: ver(rv),
          }
        : { ...x, version: ver(rv) },
    );
  }
  async inventarioSimple() {
    const rows = await this.db.query<{
      ip: string;
      mac: string | null;
      dependencia: string | null;
      ambiente: string | null;
      usuario: string | null;
    }>(`
      SELECT r.direccion_ip ip,CONVERT(VARCHAR(12),r.mac_normalizada,2) mac,u.nombre_oficial dependencia,ubicacion.nombre ambiente,CONCAT(p.apellidos,N', ',p.nombres) usuario
      FROM red.registro_inventario_simple r JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=r.unidad_organizacional_id
      JOIN org.ubicacion_fisica ubicacion ON ubicacion.ubicacion_fisica_id=r.ubicacion_fisica_id JOIN org.persona p ON p.persona_id=r.persona_id ORDER BY r.registro_inventario_simple_id DESC;
    `);
    return rows.map((row) => ({
      ip: row.ip,
      mac: row.mac ? (row.mac.match(/.{1,2}/g)?.join(':') ?? row.mac) : null,
      dependencia: row.dependencia,
      ambiente: row.ambiente,
      usuario: row.usuario,
    }));
  }
  async catalogosInventarioSimple() {
    const [dependencias, ambientes, usuarios] = await Promise.all([
      this.db.query(
        `SELECT unidad_organizacional_id id,nombre_oficial nombre FROM org.unidad_organizacional WHERE estado='ACTIVA' ORDER BY nombre_oficial;`,
      ),
      this.db.query(
        `SELECT ubicacion_fisica_id id,nombre FROM org.ubicacion_fisica WHERE estado='ACTIVA' AND tipo_ubicacion='AMBIENTE' ORDER BY nombre;`,
      ),
      this.db.query(
        `SELECT persona_id id,CONCAT(apellidos,N', ',nombres) nombre FROM org.persona WHERE estado='ACTIVO' ORDER BY apellidos,nombres;`,
      ),
    ]);
    return { dependencias, ambientes, usuarios };
  }
  async registrarInventarioSimple(
    actorId: number,
    x: { ip: string; mac: string; dependenciaId: number; ambienteId: number; usuarioId: number },
  ) {
    const address = ipText(ip(x.ip), x.ip.includes(':') ? 'IPV6' : 'IPV4');
    return this.db.transaction(async (r) => {
      const row = (
        await r.query(
          `INSERT red.registro_inventario_simple(direccion_ip,mac_normalizada,unidad_organizacional_id,ubicacion_fisica_id,persona_id) OUTPUT inserted.registro_inventario_simple_id id,inserted.row_version rv VALUES(@0,CONVERT(BINARY(6),@1,1),@2,@3,@4);`,
          [address, hex(mac(x.mac)), x.dependenciaId, x.ambienteId, x.usuarioId],
        )
      )[0];
      await this.audit(
        r,
        actorId,
        'REGISTRAR_INVENTARIO_SIMPLE',
        'RegistroInventarioSimple',
        row.id,
      );
      return { registroInventarioSimpleId: row.id, version: ver(row.rv) };
    });
  }
  async historial(t: string, id: number) {
    const n: any = {
      vlans: 'Vlan',
      subredes: 'SubredIp',
      pools: 'PoolDireccionIp',
      direcciones: 'DireccionIp',
      interfaces: 'InterfazRedBien',
      asignaciones: 'AsignacionRed',
    };
    if (!n[t])
      throw new RedError('RED_RECURSO_INVALIDO', 'El recurso solicitado no es válido.', 400);
    return this.db.query(
      "SELECT fecha_evento fechaEvento,accion,resultado,detalle,cuenta_usuario_id cuentaUsuarioId FROM aud.registro_auditoria WHERE categoria='RED' AND tipo_objeto=@0 AND clave_objeto=CONVERT(NVARCHAR(200),@1) ORDER BY fecha_evento DESC",
      [n[t], id],
    );
  }
  async crearVlan(a: number, x: any) {
    return this.db.transaction(async (r) => {
      const z = (
        await r.query(
          'INSERT red.vlan(tag,nombre,descripcion,estado,observaciones) OUTPUT inserted.vlan_id id,inserted.row_version rv VALUES(@0,@1,@2,@3,@4)',
          [
            x.tag,
            x.nombre.trim(),
            x.descripcion?.trim() || null,
            x.estado || 'ACTIVA',
            x.observaciones?.trim() || null,
          ],
        )
      )[0];
      await this.audit(r, a, 'CREAR_VLAN', 'Vlan', z.id);
      return { vlanId: z.id, version: ver(z.rv) };
    });
  }
  async crearSubred(a: number, x: any) {
    const d = ip(x.direccionRed),
      g = x.gateway ? ip(x.gateway) : null;
    return this.db.transaction(async (r) => {
      const z = (
        await r.query(
          'INSERT red.subred_ip(vlan_id,familia,direccion_red,prefijo,gateway,descripcion,estado,observaciones) OUTPUT inserted.subred_ip_id id,inserted.row_version rv VALUES(@0,@1,CONVERT(BINARY(16),@2,1),@3,CONVERT(BINARY(16),@4,1),@5,@6,@7)',
          [
            x.vlanId,
            x.familia,
            hex(d),
            x.prefijo,
            g ? hex(g) : null,
            x.descripcion?.trim() || null,
            x.estado || 'ACTIVA',
            x.observaciones?.trim() || null,
          ],
        )
      )[0];
      await this.audit(r, a, 'CREAR_SUBRED', 'SubredIp', z.id);
      return { subredIpId: z.id, version: ver(z.rv) };
    });
  }
  async crearPool(a: number, x: any) {
    const i = hex(ip(x.direccionInicio)),
      f = hex(ip(x.direccionFin));
    return this.db.transaction(async (r) => {
      if (
        (
          await r.query(
            "SELECT 1 FROM red.pool_direccion_ip WITH(UPDLOCK,HOLDLOCK) WHERE subred_ip_id=@0 AND estado='ACTIVO' AND NOT(direccion_fin<CONVERT(BINARY(16),@1,1) OR direccion_inicio>CONVERT(BINARY(16),@2,1))",
            [x.subredIpId, i, f],
          )
        )[0]
      )
        throw new RedError('RED_POOL_SOLAPADO', 'El pool se solapa con un pool activo.', 409);
      const z = (
        await r.query(
          'INSERT red.pool_direccion_ip(subred_ip_id,nombre,direccion_inicio,direccion_fin,proposito,estado,observaciones) OUTPUT inserted.pool_direccion_ip_id id,inserted.row_version rv VALUES(@0,@1,CONVERT(BINARY(16),@2,1),CONVERT(BINARY(16),@3,1),@4,@5,@6)',
          [
            x.subredIpId,
            x.nombre.trim(),
            i,
            f,
            x.proposito?.trim() || null,
            x.estado || 'ACTIVO',
            x.observaciones?.trim() || null,
          ],
        )
      )[0];
      await this.audit(r, a, 'CREAR_POOL', 'PoolDireccionIp', z.id);
      return { poolDireccionIpId: z.id, version: ver(z.rv) };
    });
  }
  async crearDireccion(a: number, x: any) {
    const d = ip(x.direccion),
      h = hex(d);
    return this.db.transaction(async (r) => {
      const s = (
        await r.query(
          'SELECT familia,direccion_red red,prefijo FROM red.subred_ip WITH(UPDLOCK,HOLDLOCK) WHERE subred_ip_id=@0',
          [x.subredIpId],
        )
      )[0];
      if (!s)
        throw new RedError('RED_SUBRED_NO_ENCONTRADA', 'La Subred seleccionada no existe.', 404);
      if (!belongs(d, Buffer.from(s.red), s.familia, Number(s.prefijo)))
        throw new RedError(
          'RED_DIRECCION_FUERA_SUBRED',
          'La dirección IP no pertenece a la Subred seleccionada.',
          422,
        );
      if (x.poolDireccionIpId) {
        const p = (
          await r.query(
            'SELECT subred_ip_id sid,direccion_inicio inicio,direccion_fin fin,estado FROM red.pool_direccion_ip WITH(UPDLOCK,HOLDLOCK) WHERE pool_direccion_ip_id=@0',
            [x.poolDireccionIpId],
          )
        )[0];
        if (!p || p.sid !== x.subredIpId)
          throw new RedError(
            'RED_POOL_SUBRED_INCOHERENTE',
            'El Pool debe pertenecer a la Subred.',
            422,
          );
        if (p.estado !== 'ACTIVO')
          throw new RedError(
            'RED_POOL_INACTIVO',
            'No se puede registrar una dirección en un Pool inactivo.',
            422,
          );
        if (
          Buffer.compare(d, Buffer.from(p.inicio)) < 0 ||
          Buffer.compare(d, Buffer.from(p.fin)) > 0
        )
          throw new RedError(
            'RED_DIRECCION_FUERA_POOL',
            'La dirección IP no pertenece al rango del Pool seleccionado.',
            422,
          );
      }
      if (
        (
          await r.query(
            'SELECT 1 FROM red.direccion_ip WITH(UPDLOCK,HOLDLOCK) WHERE subred_ip_id=@0 AND direccion=CONVERT(BINARY(16),@1,1)',
            [x.subredIpId, h],
          )
        )[0]
      )
        throw new RedError(
          'RED_DIRECCION_DUPLICADA',
          'La dirección IP ya está registrada en la Subred seleccionada.',
          409,
        );
      const z = (
        await r.query(
          'INSERT red.direccion_ip(subred_ip_id,pool_direccion_ip_id,direccion,proposito,es_asignable_bien,estado_administrativo,motivo,observaciones) OUTPUT inserted.direccion_ip_id id,inserted.row_version rv VALUES(@0,@1,CONVERT(BINARY(16),@2,1),@3,@4,@5,@6,@7)',
          [
            x.subredIpId,
            x.poolDireccionIpId || null,
            h,
            x.proposito?.trim() || null,
            x.esAsignableBien ?? true,
            x.estadoAdministrativo || 'HABILITADA',
            x.motivo?.trim() || null,
            x.observaciones?.trim() || null,
          ],
        )
      )[0];
      await this.audit(r, a, 'REGISTRAR_DIRECCION_IP', 'DireccionIp', z.id);
      return { direccionIpId: z.id, version: ver(z.rv) };
    });
  }
  async crearInterfaz(a: number, x: any) {
    const m = x.mac ? hex(mac(x.mac)) : null;
    return this.db.transaction(async (r) => {
      const b = (
        await r.query(
          'SELECT estado_validacion ev,estado_patrimonial ep FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@0',
          [x.bienId],
        )
      )[0];
      if (!b) throw new RedError('RED_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
      if (b.ev !== 'VALIDADO' || b.ep === 'BAJA_RECOMENDADA')
        throw new RedError('RED_BIEN_NO_ELEGIBLE', 'El Bien no está habilitado para Red/IP.', 422);
      const z = (
        await r.query(
          'INSERT red.interfaz_red_bien(bien_tecnologico_id,tipo,nombre_referencia,mac_normalizada,mac_legacy_ref,vigente_desde,observaciones) OUTPUT inserted.interfaz_red_bien_id id,inserted.row_version rv VALUES(@0,@1,@2,CONVERT(BINARY(6),@3,1),@4,SYSUTCDATETIME(),@5)',
          [
            x.bienId,
            x.tipo,
            x.nombreReferencia.trim(),
            m,
            x.macLegacyRef?.trim() || null,
            x.observaciones?.trim() || null,
          ],
        )
      )[0];
      await this.audit(r, a, 'REGISTRAR_INTERFAZ_RED', 'InterfazRedBien', z.id);
      return { interfazRedBienId: z.id, version: ver(z.rv) };
    });
  }
  async coincidenciasMac(v: string) {
    return this.db.query(
      'SELECT interfaz_red_bien_id interfazRedBienId,bien_tecnologico_id bienId,nombre_referencia nombreReferencia,vigente_hasta vigenteHasta FROM red.interfaz_red_bien WHERE mac_normalizada=CONVERT(BINARY(6),@0,1)',
      [hex(mac(v))],
    );
  }
  async actualizar(a: number, t: string, id: number, x: any) {
    const c: any = {
      vlans: [
        'red.vlan',
        'vlan_id',
        'Vlan',
        ['tag', 'nombre', 'descripcion', 'estado', 'observaciones'],
      ],
      pools: [
        'red.pool_direccion_ip',
        'pool_direccion_ip_id',
        'PoolDireccionIp',
        ['nombre', 'proposito', 'observaciones'],
      ],
      direcciones: [
        'red.direccion_ip',
        'direccion_ip_id',
        'DireccionIp',
        ['proposito', 'es_asignable_bien', 'estado_administrativo', 'motivo', 'observaciones'],
      ],
      interfaces: [
        'red.interfaz_red_bien',
        'interfaz_red_bien_id',
        'InterfazRedBien',
        ['nombre_referencia', 'mac_normalizada', 'mac_legacy_ref', 'observaciones'],
      ],
      subredes: [
        'red.subred_ip',
        'subred_ip_id',
        'SubredIp',
        ['descripcion', 'estado', 'observaciones'],
      ],
    }[t];
    if (!c) throw new RedError('RED_RECURSO_INVALIDO', 'El recurso solicitado no es válido.', 400);
    const v: any = {
      tag: x.tag,
      nombre: x.nombre?.trim(),
      descripcion: x.descripcion,
      estado: x.estado ?? x.estadoPool,
      proposito: x.proposito,
      es_asignable_bien: x.esAsignableBien,
      estado_administrativo: x.estadoAdministrativo,
      motivo: x.motivo,
      observaciones: x.observaciones,
      nombre_referencia: x.nombreReferencia?.trim(),
      mac_normalizada: x.mac === undefined ? undefined : x.mac === null ? null : hex(mac(x.mac)),
      mac_legacy_ref: x.macLegacyRef,
    };
    const k = c[3].filter((z: string) => v[z] !== undefined);
    if (!k.length)
      throw new RedError('RED_ACTUALIZACION_VACIA', 'No se recibieron campos editables.', 422);
    return this.db.transaction(async (r) => {
      const set = k
          .map((z: string, n: number) =>
            z === 'mac_normalizada' ? `${z}=CONVERT(BINARY(6),@${n + 1},1)` : `${z}=@${n + 1}`,
          )
          .join(','),
        z = (
          await r.query(
            `UPDATE ${c[0]} SET ${set} OUTPUT inserted.row_version rv WHERE ${c[1]}=@0 AND row_version=@${k.length + 1}`,
            [id, ...k.map((q: string) => v[q]), Buffer.from(x.version, 'base64url')],
          )
        )[0];
      if (!z)
        throw new RedError(
          'RED_VERSION_CONFLICTO',
          'El registro fue modificado por otra operación.',
          409,
        );
      await this.audit(r, a, `ACTUALIZAR_${c[2].toUpperCase()}`, c[2], id);
      return { id, version: ver(z.rv) };
    });
  }
  async asignaciones(i?: number) {
    const q = `SELECT asignacion_red_id asignacionRedId,interfaz_red_bien_id interfazRedBienId,tipo,direccion_ip_id direccionIpId,pool_direccion_ip_id poolDireccionIpId,subred_ip_id subredIpId,vigente_desde vigenteDesde,vigente_hasta vigenteHasta,motivo_fin motivoFin,observaciones,row_version rowVersion FROM red.asignacion_red${i ? ' WHERE interfaz_red_bien_id=@0' : ''} ORDER BY vigente_desde DESC,asignacion_red_id DESC`;
    return (await this.db.query<any>(q, i ? [i] : [])).map(({ rowVersion, ...x }: any) => ({
      ...x,
      version: ver(rowVersion),
    }));
  }
  async crearAsignacion(a: number, x: any) {
    return this.db.transaction(async (r) => {
      const d = new Date(x.vigenteDesde);
      if (Number.isNaN(d.valueOf()))
        throw new RedError('RED_VIGENCIA_INVALIDA', 'La fecha de vigencia no es válida.', 422);
      const i = (
        await r.query(
          'SELECT interfaz_red_bien_id id,mac_normalizada mac,vigente_hasta hasta FROM red.interfaz_red_bien WITH(UPDLOCK,HOLDLOCK) WHERE interfaz_red_bien_id=@0',
          [x.interfazRedBienId],
        )
      )[0];
      if (!i) throw new RedError('RED_INTERFAZ_NO_ENCONTRADA', 'La Interfaz no existe.', 404);
      if (i.hasta)
        throw new RedError(
          'RED_INTERFAZ_FINALIZADA',
          'No se puede configurar una interfaz finalizada.',
          409,
        );
      if (x.tipo === 'RESERVA_DHCP' && !i.mac)
        throw new RedError(
          'RED_RESERVA_REQUIERE_MAC',
          'La reserva DHCP exige una MAC normalizada.',
          422,
        );
      if (
        (x.tipo === 'DHCP' && !(x.poolDireccionIpId || x.subredIpId)) ||
        (x.tipo !== 'DHCP' && !x.direccionIpId)
      )
        throw new RedError(
          'RED_ASIGNACION_REFERENCIA_INVALIDA',
          'La configuración no contiene la referencia requerida.',
          422,
        );
      if (x.direccionIpId) {
        const q = (
          await r.query(
            'SELECT direccion_ip_id id,estado_administrativo estado,es_asignable_bien asignable FROM red.direccion_ip WITH(UPDLOCK,HOLDLOCK) WHERE direccion_ip_id=@0',
            [x.direccionIpId],
          )
        )[0];
        if (!q)
          throw new RedError('RED_DIRECCION_NO_ENCONTRADA', 'La Dirección IP no existe.', 404);
        if (q.estado !== 'HABILITADA' || !q.asignable)
          throw new RedError(
            'RED_DIRECCION_NO_DISPONIBLE',
            'La Dirección IP no está disponible.',
            422,
          );
        if (
          (
            await r.query(
              'SELECT 1 FROM red.asignacion_red WITH(UPDLOCK,HOLDLOCK) WHERE direccion_ip_id=@0 AND vigente_hasta IS NULL',
              [x.direccionIpId],
            )
          )[0]
        )
          throw new RedError(
            'RED_DIRECCION_OCUPADA',
            'La Dirección IP ya tiene una ocupación o reserva activa.',
            409,
          );
      }
      const z = (
        await r.query(
          'INSERT red.asignacion_red(interfaz_red_bien_id,tipo,direccion_ip_id,pool_direccion_ip_id,subred_ip_id,vigente_desde,observaciones) OUTPUT inserted.asignacion_red_id id,inserted.row_version rv VALUES(@0,@1,@2,@3,@4,@5,@6)',
          [
            x.interfazRedBienId,
            x.tipo,
            x.direccionIpId || null,
            x.poolDireccionIpId || null,
            x.subredIpId || null,
            d,
            x.observaciones?.trim() || null,
          ],
        )
      )[0];
      await this.audit(r, a, 'CREAR_ASIGNACION_RED', 'AsignacionRed', z.id);
      return { asignacionRedId: z.id, version: ver(z.rv) };
    });
  }
  async finalizarAsignacion(a: number, id: number, x: any) {
    return this.db.transaction(async (r) => {
      const h = new Date(x.vigenteHasta),
        q = (
          await r.query(
            'SELECT vigente_desde desde,vigente_hasta hasta FROM red.asignacion_red WITH(UPDLOCK,HOLDLOCK) WHERE asignacion_red_id=@0',
            [id],
          )
        )[0];
      if (!q) throw new RedError('RED_ASIGNACION_NO_ENCONTRADA', 'La Asignación no existe.', 404);
      if (q.hasta)
        throw new RedError('RED_ASIGNACION_FINALIZADA', 'La Asignación ya fue finalizada.', 409);
      if (Number.isNaN(h.valueOf()) || h <= new Date(q.desde))
        throw new RedError('RED_VIGENCIA_INVALIDA', 'La fecha de finalización no es válida.', 422);
      const z = (
        await r.query(
          'UPDATE red.asignacion_red SET vigente_hasta=@1,motivo_fin=@2 OUTPUT inserted.row_version rv WHERE asignacion_red_id=@0 AND row_version=@3 AND vigente_hasta IS NULL',
          [id, h, x.motivoFin.trim(), Buffer.from(x.version, 'base64url')],
        )
      )[0];
      if (!z)
        throw new RedError(
          'RED_VERSION_CONFLICTO',
          'El registro fue modificado por otra operación.',
          409,
        );
      await this.audit(r, a, 'FINALIZAR_ASIGNACION_RED', 'AsignacionRed', id);
      return { asignacionRedId: id, version: ver(z.rv) };
    });
  }
}
