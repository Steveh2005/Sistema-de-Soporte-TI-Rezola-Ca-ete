import { describe, expect, it, vi } from 'vitest';
import { DatabaseService } from '../src/infrastructure/database/database.service';
import { SqlAuditoriaOrganizacionAdapter } from '../src/modules/organizacion/infrastructure/auditoria/auditoria.adapter';

function fixture() {
  const runners: Array<ReturnType<typeof runner>> = [];
  const source = {
    isInitialized: true,
    createQueryRunner: vi.fn(() => {
      const value = runner();
      runners.push(value);
      return value;
    }),
  };
  const database = new DatabaseService({} as never);
  Reflect.set(database, 'dataSource', source);
  return { database, source, runners };
}

function runner() {
  return {
    connect: vi.fn().mockResolvedValue(undefined),
    startTransaction: vi.fn().mockResolvedValue(undefined),
    commitTransaction: vi.fn().mockResolvedValue(undefined),
    rollbackTransaction: vi.fn().mockResolvedValue(undefined),
    release: vi.fn().mockResolvedValue(undefined),
    query: vi.fn().mockResolvedValue([]),
  };
}

describe('DatabaseService transaction context', () => {
  it('reutiliza el mismo runner para repositorio y auditoría y confirma una vez', async () => {
    const { database, source, runners } = fixture();
    const auditoria = new SqlAuditoriaOrganizacionAdapter(database);
    await database.transaction(async (outer) => {
      await database.transaction(async (repositoryRunner) => {
        expect(repositoryRunner).toBe(outer);
        await repositoryRunner.query('BUSINESS');
      });
      await auditoria.registrar({
        accion: 'TEST',
        tipoObjeto: 'Test',
        claveObjeto: 1,
        resultado: 'EXITO',
        actor: { cuentaId: 1, operationId: '00000000-0000-0000-0000-000000000001' },
      });
    });
    expect(source.createQueryRunner).toHaveBeenCalledTimes(1);
    expect(runners[0]!.query).toHaveBeenCalledTimes(2);
    expect(runners[0]!.commitTransaction).toHaveBeenCalledTimes(1);
    expect(runners[0]!.rollbackTransaction).not.toHaveBeenCalled();
  });

  it('revierte negocio y auditoría y limpia el contexto después de rollback', async () => {
    const { database, source, runners } = fixture();
    const auditoria = new SqlAuditoriaOrganizacionAdapter(database);
    await expect(
      database.transaction(async (outer) => {
        await outer.query('BUSINESS');
        await auditoria.registrar({
          accion: 'TEST',
          tipoObjeto: 'Test',
          claveObjeto: 1,
          resultado: 'EXITO',
          actor: { cuentaId: 1, operationId: '00000000-0000-0000-0000-000000000001' },
        });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(runners[0]!.rollbackTransaction).toHaveBeenCalledTimes(1);
    await database.transaction(async () => undefined);
    expect(source.createQueryRunner).toHaveBeenCalledTimes(2);
    expect(runners[1]).not.toBe(runners[0]);
  });

  it('limpia el contexto después de commit', async () => {
    const { database, source } = fixture();
    await database.transaction(async () => undefined);
    await database.transaction(async () => undefined);
    expect(source.createQueryRunner).toHaveBeenCalledTimes(2);
  });
});
