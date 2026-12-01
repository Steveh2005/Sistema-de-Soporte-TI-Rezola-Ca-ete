/* eslint-disable @typescript-eslint/no-explicit-any -- Adaptador SQL transitorio hasta estabilizar los DTO de Software. */
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
@Injectable()
export class SoftwareService {
  constructor(private readonly db: DatabaseService) {}
  productos() {
    return this.db.query(
      `SELECT producto_software_id productoId,nombre,regimen_control regimenControl,estado FROM sw.producto_software ORDER BY nombre`,
    );
  }
  versiones(productoId?: number) {
    return this.db.query(
      `SELECT version_software_id versionId,producto_software_id productoId,etiqueta,estado FROM sw.version_software WHERE (@0 IS NULL OR producto_software_id=@0) ORDER BY etiqueta`,
      [productoId ?? null],
    );
  }
  licencias() {
    return this.db.query(
      `SELECT l.licencia_software_id licenciaId,l.producto_software_id productoId,l.cantidad_derechos derechos,l.estado,l.modalidad,COUNT(a.asignacion_licencia_id) asignadas FROM sw.licencia_software l LEFT JOIN sw.asignacion_licencia a ON a.licencia_software_id=l.licencia_software_id AND a.vigente_hasta IS NULL GROUP BY l.licencia_software_id,l.producto_software_id,l.cantidad_derechos,l.estado,l.modalidad`,
    );
  }
  async crearProducto(i: any) {
    return (
      await this.db.query(
        `INSERT sw.producto_software(nombre,regimen_control,descripcion) OUTPUT inserted.producto_software_id productoId VALUES(@0,@1,@2)`,
        [i.nombre.trim(), i.regimenControl, i.descripcion?.trim() || null],
      )
    )[0];
  }
  async crearVersion(i: any) {
    return (
      await this.db.query(
        `INSERT sw.version_software(producto_software_id,etiqueta,fecha_publicacion) OUTPUT inserted.version_software_id versionId VALUES(@0,@1,@2)`,
        [i.productoId, i.etiqueta.trim(), i.fechaPublicacion || null],
      )
    )[0];
  }
  async crearLicencia(i: any) {
    return this.db.transaction(async (r) => {
      if (i.versionId) {
        const v = (
          await r.query(
            'SELECT producto_software_id productoId FROM sw.version_software WHERE version_software_id=@0',
            [i.versionId],
          )
        )[0];
        if (!v || Number(v.productoId) !== Number(i.productoId))
          throw new UnprocessableEntityException(
            'La versión debe pertenecer al producto de la licencia.',
          );
      }
      return (
        await r.query(
          `INSERT sw.licencia_software(producto_software_id,version_software_id,cantidad_derechos,modalidad,fecha_inicio,fecha_fin,referencia_compra) OUTPUT inserted.licencia_software_id licenciaId VALUES(@0,@1,@2,@3,@4,@5,@6)`,
          [
            i.productoId,
            i.versionId ?? null,
            i.cantidadDerechos,
            i.modalidad,
            i.fechaInicio || null,
            i.fechaFin || null,
            i.referenciaCompra?.trim() || null,
          ],
        )
      )[0];
    });
  }
  async asignar(licenciaId: number, i: any) {
    return this.db.transaction(async (r) => {
      const l = (
        await r.query(
          `SELECT l.cantidad_derechos derechos,l.estado,l.modalidad,l.fecha_inicio inicio,l.fecha_fin fin,p.regimen_control regimen FROM sw.licencia_software l WITH(UPDLOCK,HOLDLOCK) JOIN sw.producto_software p ON p.producto_software_id=l.producto_software_id WHERE l.licencia_software_id=@0`,
          [licenciaId],
        )
      )[0];
      if (!l) throw new NotFoundException('Licencia no encontrada.');
      if (
        l.regimen !== 'CONTROLADO' ||
        l.estado !== 'HABILITADA' ||
        (l.modalidad === 'TEMPORAL' && (!l.inicio || !l.fin || new Date(l.fin) < new Date()))
      )
        throw new UnprocessableEntityException('La licencia no está disponible.');
      const n = (
        await r.query(
          `SELECT COUNT(*) n FROM sw.asignacion_licencia WITH(UPDLOCK,HOLDLOCK) WHERE licencia_software_id=@0 AND vigente_hasta IS NULL`,
          [licenciaId],
        )
      )[0];
      if (Number(n.n) >= Number(l.derechos))
        throw new ConflictException('No hay cupos de licencia disponibles.');
      const b = (
        await r.query('SELECT 1 ok FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@0', [
          i.bienId,
        ])
      )[0];
      if (!b) throw new NotFoundException('Bien no encontrado.');
      return (
        await r.query(
          `INSERT sw.asignacion_licencia(licencia_software_id,bien_tecnologico_id,observaciones) OUTPUT inserted.asignacion_licencia_id asignacionLicenciaId VALUES(@0,@1,@2)`,
          [licenciaId, i.bienId, i.observaciones?.trim() || null],
        )
      )[0];
    });
  }
  async liberar(id: number, i: any) {
    const x = await this.db.query(
      `UPDATE sw.asignacion_licencia SET vigente_hasta=SYSUTCDATETIME(),motivo_liberacion=@1 OUTPUT inserted.asignacion_licencia_id asignacionLicenciaId WHERE asignacion_licencia_id=@0 AND vigente_hasta IS NULL`,
      [id, i.motivoLiberacion.trim()],
    );
    if (!x[0]) throw new ConflictException('La asignación ya fue liberada.');
    return x[0];
  }
  async instalar(i: any) {
    return this.db.transaction(async (r) => {
      const v = (
        await r.query(
          'SELECT producto_software_id productoId FROM sw.version_software WHERE version_software_id=@0',
          [i.versionId],
        )
      )[0];
      if (!v) throw new NotFoundException('Versión no encontrada.');
      if (i.asignacionLicenciaId) {
        const a = (
          await r.query(
            `SELECT l.producto_software_id productoId,a.bien_tecnologico_id bienId FROM sw.asignacion_licencia a JOIN sw.licencia_software l ON l.licencia_software_id=a.licencia_software_id WHERE a.asignacion_licencia_id=@0 AND a.vigente_hasta IS NULL`,
            [i.asignacionLicenciaId],
          )
        )[0];
        if (!a || a.bienId !== i.bienId || a.productoId !== v.productoId)
          throw new UnprocessableEntityException('La asignación no corresponde al bien y versión.');
      }
      return (
        await r.query(
          `INSERT sw.instalacion_software(bien_tecnologico_id,version_software_id,asignacion_licencia_id,fecha_instalacion) OUTPUT inserted.instalacion_software_id instalacionId VALUES(@0,@1,@2,@3)`,
          [i.bienId, i.versionId, i.asignacionLicenciaId ?? null, i.fechaInstalacion || null],
        )
      )[0];
    });
  }
}
