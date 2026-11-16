import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { StockError } from '../domain/stock.errors';

type Movimiento = {
  componenteId: number;
  tipo: 'ENTRADA' | 'ENTREGA' | 'SALIDA' | 'CONSUMO' | 'DEVOLUCION' | 'TRASLADO' | 'AJUSTE';
  cantidad: number;
  ubicacionOrigenId?: number;
  ubicacionDestinoId?: number;
  fechaEfectiva: string;
  procedencia?: string;
  motivo?: string;
  observaciones?: string;
  unidadComponenteId?: number;
};

type SaldoRow = { cantidad?: number | string };
@Injectable()
export class StockOperativoService {
  constructor(private readonly db: DatabaseService) {}
  async saldo(componenteId: number, ubicacionId: number) {
    return this.saldoRunner(this.db, componenteId, ubicacionId);
  }
  async movimientos(componenteId?: number) {
    return this.db.query(
      `SELECT movimiento_componente_id movimientoId,componente_accesorio_id componenteId,unidad_componente_id unidadComponenteId,tipo,cantidad,ubicacion_origen_id ubicacionOrigenId,ubicacion_destino_id ubicacionDestinoId,fecha_efectiva fechaEfectiva,fecha_registro fechaRegistro,procedencia,motivo,observaciones,estado FROM stock.movimiento_componente WHERE (@0 IS NULL OR componente_accesorio_id=@0) ORDER BY fecha_registro DESC,movimiento_componente_id DESC`,
      [componenteId ?? null],
    );
  }
  async unidades(componenteId: number) {
    if (!Number.isInteger(componenteId) || componenteId < 1)
      throw new StockError('STOCK_SOLICITUD_INVALIDA', 'El componente es inválido.', 400);
    return this.db.query(
      `SELECT unidad_componente_id unidadComponenteId,componente_accesorio_id componenteId,codigo,serie,estado,observaciones
       FROM stock.unidad_componente
       WHERE componente_accesorio_id=@0
       ORDER BY unidad_componente_id DESC`,
      [componenteId],
    );
  }
  async crearUnidad(input: {
    componenteId: number;
    codigo?: string;
    serie?: string;
    estado?: 'NORMAL' | 'REGULAR' | 'DE_BAJA';
    observaciones?: string;
  }) {
    return this.db.transaction(async (r) => {
      const c = (
        await r.query(
          'SELECT modalidad,estado FROM stock.componente_accesorio WHERE componente_accesorio_id=@0',
          [input.componenteId],
        )
      )[0];
      if (!c)
        throw new StockError('STOCK_COMPONENTE_NO_ENCONTRADO', 'El Componente no existe.', 404);
      if (c.modalidad !== 'INDIVIDUAL')
        throw new StockError(
          'STOCK_UNIDAD_NO_APLICA',
          'Solo los componentes individuales tienen unidades.',
          422,
        );
      const x = (
        await r.query(
          'INSERT stock.unidad_componente(componente_accesorio_id,codigo,serie,estado,observaciones) OUTPUT inserted.unidad_componente_id unidadComponenteId VALUES(@0,@1,@2,@3,@4)',
          [
            input.componenteId,
            input.codigo?.trim() || null,
            input.serie?.trim() || null,
            input.estado || 'NORMAL',
            input.observaciones?.trim() || null,
          ],
        )
      )[0];
      return x;
    });
  }
  async registrar(cuentaId: number, input: Movimiento) {
    return this.db.transaction(async (r) => {
      const tipo = input.tipo,
        out = ['SALIDA', 'ENTREGA', 'CONSUMO'].includes(tipo) || tipo === 'TRASLADO',
        origin = input.ubicacionOrigenId,
        dest = input.ubicacionDestinoId;
      if (
        ((tipo === 'ENTRADA' || tipo === 'DEVOLUCION') && !dest) ||
        (['SALIDA', 'ENTREGA', 'CONSUMO'].includes(tipo) && !origin) ||
        (tipo === 'TRASLADO' && (!origin || !dest || origin === dest)) ||
        (tipo === 'AJUSTE' && Boolean(origin) === Boolean(dest))
      )
        throw new StockError(
          'STOCK_MOVIMIENTO_INVALIDO',
          'Origen y destino no corresponden al tipo de movimiento.',
          422,
        );
      const c = (
        await r.query(
          'SELECT estado,modalidad FROM stock.componente_accesorio WITH(UPDLOCK,HOLDLOCK) WHERE componente_accesorio_id=@0',
          [input.componenteId],
        )
      )[0];
      if (!c || c.estado !== 'ACTIVO')
        throw new StockError(
          'STOCK_COMPONENTE_NO_UTILIZABLE',
          'El Componente no existe o está inactivo.',
          422,
        );
      if (input.unidadComponenteId) {
        const u = (
          await r.query(
            'SELECT componente_accesorio_id componenteId,estado FROM stock.unidad_componente WITH(UPDLOCK,HOLDLOCK) WHERE unidad_componente_id=@0',
            [input.unidadComponenteId],
          )
        )[0];
        if (!u || u.componenteId !== input.componenteId || u.estado === 'DE_BAJA')
          throw new StockError(
            'STOCK_UNIDAD_INVALIDA',
            'La Unidad no corresponde al componente o no es usable.',
            422,
          );
        if (input.cantidad !== 1)
          throw new StockError(
            'STOCK_CANTIDAD_UNIDAD',
            'Una Unidad individual se mueve en cantidad 1.',
            422,
          );
      }
      if (out) {
        const s = await this.saldoRunner(r, input.componenteId, origin!);
        if (s.cantidadDisponible < input.cantidad)
          throw new StockError(
            'STOCK_INSUFICIENTE',
            'No hay saldo suficiente en la ubicación origen.',
            422,
            { disponible: s.cantidadDisponible },
          );
      }
      const x = (
        await r.query(
          'INSERT stock.movimiento_componente(componente_accesorio_id,unidad_componente_id,tipo,cantidad,ubicacion_origen_id,ubicacion_destino_id,fecha_efectiva,procedencia,motivo,observaciones) OUTPUT inserted.movimiento_componente_id movimientoId VALUES(@0,@1,@2,@3,@4,@5,@6,@7,@8,@9)',
          [
            input.componenteId,
            input.unidadComponenteId ?? null,
            tipo,
            input.cantidad,
            origin ?? null,
            dest ?? null,
            new Date(input.fechaEfectiva),
            input.procedencia?.trim() || null,
            input.motivo?.trim() || null,
            input.observaciones?.trim() || null,
          ],
        )
      )[0];
      await r.query(
        "INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'STOCK','REGISTRAR_MOVIMIENTO','MovimientoComponente',CONVERT(NVARCHAR(200),@1),'EXITO')",
        [cuentaId, x.movimientoId],
      );
      return x;
    });
  }
  private async saldoRunner(
    r: { query: (q: string, p?: unknown[]) => Promise<SaldoRow[]> },
    componenteId: number,
    ubicacionId: number,
  ) {
    const rows = await r.query(
      `SELECT COALESCE(SUM(CASE WHEN ubicacion_destino_id=@1 THEN cantidad ELSE 0 END)-SUM(CASE WHEN ubicacion_origen_id=@1 THEN cantidad ELSE 0 END),0) cantidad FROM stock.movimiento_componente WITH(UPDLOCK,HOLDLOCK) WHERE componente_accesorio_id=@0 AND estado='EFECTIVO' AND (ubicacion_origen_id=@1 OR ubicacion_destino_id=@1)`,
      [componenteId, ubicacionId],
    );
    return { componenteId, ubicacionId, cantidadDisponible: Number(rows[0]?.cantidad ?? 0) };
  }
}
