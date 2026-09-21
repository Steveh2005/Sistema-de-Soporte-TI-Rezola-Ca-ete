import { Injectable } from '@nestjs/common';
import type { ActorOperacion } from '../domain/organizacion.models';
import { AuditoriaPort } from './ports/auditoria.port';
import { TransactionManagerPort } from './ports/transaction-manager.port';

@Injectable()
export class OrganizacionMutationExecutor {
  constructor(
    private readonly transactions?: TransactionManagerPort,
    private readonly auditoria?: AuditoriaPort,
  ) {}

  execute<T>(
    actor: ActorOperacion,
    accion: string,
    tipoObjeto: string,
    clave: (result: T) => number,
    operation: () => Promise<T>,
  ): Promise<T> {
    const execute = async () => {
      const result = await operation();
      await this.auditoria?.registrar({
        accion,
        tipoObjeto,
        claveObjeto: clave(result),
        resultado: 'EXITO',
        actor,
      });
      return result;
    };
    return this.transactions ? this.transactions.execute(execute) : execute();
  }
}
