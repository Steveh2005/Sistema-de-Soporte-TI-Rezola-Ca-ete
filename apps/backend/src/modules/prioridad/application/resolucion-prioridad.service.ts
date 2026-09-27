import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { PrioridadError } from '../domain/prioridad.errors';
import type { Criticidad, Impacto, Prioridad, Severidad } from '../domain/prioridad.values';
import { PoliticaPrioridadRepository } from '../infrastructure/persistence/politica-prioridad.repository';

export type PrioridadResuelta = {
  politicaId: number;
  reglaId: number;
  prioridadResultante: Prioridad;
};

/** Resuelve una regla dentro de la transacción del consumidor; no abre una propia. */
@Injectable()
export class ResolucionPrioridadService {
  constructor(private readonly repository: PoliticaPrioridadRepository) {}

  async resolverCalculada(
    runner: QueryRunner,
    criticidad: Criticidad,
    impacto: Impacto,
    severidad: Severidad,
  ): Promise<PrioridadResuelta> {
    const politicas = await this.repository.activaBloqueada(runner);
    if (politicas.length !== 1)
      throw new PrioridadError(
        'PRIORIDAD_POLITICA_ACTIVA_REQUERIDA',
        'Se requiere exactamente una Politica ACTIVA.',
        422,
      );
    const politica = politicas[0]!;
    const reglas = await this.repository.reglaActivaBloqueada(
      runner,
      politica.politicaId,
      criticidad,
      impacto,
      severidad,
    );
    if (reglas.length !== 1)
      throw new PrioridadError(
        'PRIORIDAD_REGLA_ACTIVA_REQUERIDA',
        'No existe una Regla exacta para la Politica ACTIVA.',
        422,
      );
    const regla = reglas[0]!;
    return {
      politicaId: politica.politicaId,
      reglaId: regla.reglaId,
      prioridadResultante: regla.prioridadResultante,
    };
  }
}
