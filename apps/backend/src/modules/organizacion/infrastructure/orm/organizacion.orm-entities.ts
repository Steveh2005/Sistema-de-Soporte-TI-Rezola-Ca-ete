import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

abstract class VersionedEntity {
  @Column({ name: 'row_version', type: 'rowversion', insert: false, update: false })
  rowVersion!: Buffer;
}

@Entity({ schema: 'org', name: 'unidad_organizacional' })
export class UnidadOrganizacionalOrmEntity extends VersionedEntity {
  @PrimaryGeneratedColumn({ name: 'unidad_organizacional_id', type: 'int' })
  unidadOrganizacionalId!: number;
  @Column({ name: 'unidad_padre_id', type: 'int', nullable: true }) unidadPadreId!: number | null;
  @Column({ name: 'nombre_oficial', type: 'nvarchar', length: 200 }) nombreOficial!: string;
  @Column({ name: 'tipo_unidad', type: 'varchar', length: 30, nullable: true })
  tipoUnidad!: string | null;
  @Column({ name: 'criticidad_configurada', type: 'varchar', length: 10, nullable: true })
  criticidadConfigurada!: string | null;
  @Column({ type: 'varchar', length: 10 }) estado!: string;
  @Column({ type: 'nvarchar', length: 1000, nullable: true }) observaciones!: string | null;
}

@Entity({ schema: 'org', name: 'alias_unidad_organizacional' })
export class AliasUnidadOrganizacionalOrmEntity {
  @PrimaryGeneratedColumn({ name: 'alias_unidad_organizacional_id', type: 'int' })
  aliasUnidadOrganizacionalId!: number;
  @Column({ name: 'unidad_organizacional_id', type: 'int' }) unidadOrganizacionalId!: number;
  @Column({ type: 'nvarchar', length: 200 }) alias!: string;
}

@Entity({ schema: 'org', name: 'ubicacion_fisica' })
export class UbicacionFisicaOrmEntity extends VersionedEntity {
  @PrimaryGeneratedColumn({ name: 'ubicacion_fisica_id', type: 'int' }) ubicacionFisicaId!: number;
  @Column({ name: 'ubicacion_padre_id', type: 'int', nullable: true }) ubicacionPadreId!:
    number | null;
  @Column({ type: 'nvarchar', length: 200 }) nombre!: string;
  @Column({ name: 'tipo_ubicacion', type: 'varchar', length: 20 }) tipoUbicacion!: string;
  @Column({ type: 'varchar', length: 10 }) estado!: string;
  @Column({ type: 'nvarchar', length: 1000, nullable: true }) observaciones!: string | null;
}

@Entity({ schema: 'org', name: 'asignacion_organizacional_persona' })
export class AsignacionOrganizacionalPersonaOrmEntity {
  @PrimaryGeneratedColumn({ name: 'asignacion_organizacional_persona_id', type: 'int' })
  asignacionOrganizacionalPersonaId!: number;
  @Column({ name: 'persona_id', type: 'int' }) personaId!: number;
  @Column({ name: 'unidad_organizacional_id', type: 'int' }) unidadOrganizacionalId!: number;
  @Column({ name: 'cargo_referencia', type: 'nvarchar', length: 150, nullable: true })
  cargoReferencia!: string | null;
  @Column({ name: 'vigente_desde', type: 'datetime2', precision: 0 }) vigenteDesde!: Date;
  @Column({ name: 'vigente_hasta', type: 'datetime2', precision: 0, nullable: true })
  vigenteHasta!: Date | null;
  @Column({ type: 'nvarchar', length: 1000, nullable: true }) observaciones!: string | null;
}

@Entity({ schema: 'org', name: 'funcion_institucional' })
export class FuncionInstitucionalOrmEntity extends VersionedEntity {
  @PrimaryGeneratedColumn({ name: 'funcion_institucional_id', type: 'int' })
  funcionInstitucionalId!: number;
  @Column({ type: 'varchar', length: 100 }) codigo!: string;
  @Column({ type: 'nvarchar', length: 150 }) nombre!: string;
  @Column({ type: 'nvarchar', length: 1000, nullable: true }) descripcion!: string | null;
  @Column({ type: 'varchar', length: 10 }) estado!: string;
}

@Entity({ schema: 'org', name: 'asignacion_funcion_institucional' })
export class AsignacionFuncionInstitucionalOrmEntity {
  @PrimaryGeneratedColumn({ name: 'asignacion_funcion_institucional_id', type: 'int' })
  asignacionFuncionInstitucionalId!: number;
  @Column({ name: 'persona_id', type: 'int' }) personaId!: number;
  @Column({ name: 'funcion_institucional_id', type: 'int' }) funcionInstitucionalId!: number;
  @Column({ type: 'varchar', length: 15 }) modalidad!: string;
  @Column({ name: 'vigente_desde', type: 'datetime2', precision: 0 }) vigenteDesde!: Date;
  @Column({ name: 'vigente_hasta', type: 'datetime2', precision: 0, nullable: true })
  vigenteHasta!: Date | null;
  @Column({ type: 'nvarchar', length: 1000, nullable: true }) observaciones!: string | null;
}
