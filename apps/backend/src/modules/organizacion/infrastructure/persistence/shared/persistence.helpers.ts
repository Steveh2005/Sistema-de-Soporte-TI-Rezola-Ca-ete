/* eslint-disable @typescript-eslint/no-explicit-any */
import * as organizacion_values_1 from '../../../domain/organizacion.values';
import * as organizacion_errors_1 from '../../../domain/organizacion.errors';

export function page(result: any, pageNumber: any, pageSize: any) {
  return {
    items: result.rows,
    pagination: {
      page: pageNumber,
      pageSize,
      totalItems: result.total,
      totalPages: Math.ceil(result.total / pageSize),
    },
  };
}
export function mapUnidad(row: any) {
  return { ...row, version: (0, organizacion_values_1.encodeVersion)(Buffer.from(row.rowVersion)) };
}
export function mapUbicacion(row: any) {
  return { ...row, version: (0, organizacion_values_1.encodeVersion)(Buffer.from(row.rowVersion)) };
}
export function mapFuncion(row: any) {
  return { ...row, version: (0, organizacion_values_1.encodeVersion)(Buffer.from(row.rowVersion)) };
}
export function mapUnidadEntity(row: any) {
  return {
    unidadId: row.unidadOrganizacionalId,
    unidadPadreId: row.unidadPadreId,
    nombreOficial: row.nombreOficial,
    tipoUnidad: row.tipoUnidad,
    criticidadConfigurada: row.criticidadConfigurada,
    estado: row.estado,
    observaciones: row.observaciones,
    version: (0, organizacion_values_1.encodeVersion)(Buffer.from(row.rowVersion)),
  };
}
export function mapUbicacionEntity(row: any) {
  return {
    ubicacionId: row.ubicacionFisicaId,
    ubicacionPadreId: row.ubicacionPadreId,
    nombre: row.nombre,
    tipoUbicacion: row.tipoUbicacion,
    estado: row.estado,
    observaciones: row.observaciones,
    version: (0, organizacion_values_1.encodeVersion)(Buffer.from(row.rowVersion)),
  };
}
export function mapFuncionEntity(row: any) {
  return {
    funcionId: row.funcionInstitucionalId,
    codigo: row.codigo,
    nombre: row.nombre,
    descripcion: row.descripcion,
    estado: row.estado,
    version: (0, organizacion_values_1.encodeVersion)(Buffer.from(row.rowVersion)),
  };
}
export function mapAsignacion(row: any) {
  return {
    ...row,
    vigenteDesde: (0, organizacion_values_1.toUtc)(row.vigenteDesde),
    vigenteHasta: (0, organizacion_values_1.toUtc)(row.vigenteHasta),
  };
}
export function mapAsignacionFuncion(row: any) {
  return {
    ...row,
    vigenteDesde: (0, organizacion_values_1.toUtc)(row.vigenteDesde),
    vigenteHasta: (0, organizacion_values_1.toUtc)(row.vigenteHasta),
  };
}
export function isUniqueViolation(error: any, objectName: any) {
  const candidate = error;
  const number = candidate.driverError?.number;
  const message = `${candidate.driverError?.message ?? ''} ${candidate.message ?? ''}`;
  return (number === 2601 || number === 2627) && message.includes(objectName);
}
export async function hierarchyLock(runner: any, resource: any) {
  const rows = await runner.query(
    `DECLARE @resultado INT;
     EXEC @resultado = sys.sp_getapplock
       @Resource = @0,
       @LockMode = 'Exclusive',
       @LockOwner = 'Transaction',
       @LockTimeout = 30000;
     SELECT @resultado AS resultado;`,
    [resource],
  );
  if (!rows[0] || rows[0].resultado < 0) {
    throw new organizacion_errors_1.OrganizacionError(
      'ORGANIZACION_LOCK_NO_DISPONIBLE',
      'No fue posible serializar la modificación de la jerarquía.',
      409,
    );
  }
}
export async function audit(
  _runner: any,
  _actor: any,
  _action: any,
  _objectType: any,
  _objectKey: any,
) {
  void _runner;
  void _actor;
  void _action;
  void _objectType;
  void _objectKey;
  // La auditoría se orquesta en application mediante AuditoriaPort.
}
export async function assertVersionedResult(
  runner: any,
  rows: any,
  table: any,
  idColumn: any,
  id: any,
  notFoundCode: any,
) {
  if (rows[0]) return rows[0];
  const exists = await runner.query(`SELECT 1 AS existe FROM ${table} WHERE ${idColumn} = @0;`, [
    id,
  ]);
  if (!exists[0])
    throw new organizacion_errors_1.OrganizacionError(notFoundCode, 'El recurso no existe.', 404);
  throw new organizacion_errors_1.OrganizacionError(
    'ORGANIZACION_VERSION_CONFLICTO',
    'El registro fue modificado por otra operación.',
    409,
  );
}
