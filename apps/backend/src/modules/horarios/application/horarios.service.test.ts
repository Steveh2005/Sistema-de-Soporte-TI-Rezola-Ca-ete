import { describe, expect, it, vi } from 'vitest';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { HorariosService } from './horarios.service';

describe('HorariosService', () => {
  it('rechaza una fecha fuera del mes del rol', async () => {
    const query = vi.fn().mockResolvedValue([{ regimen: 'CAS', anio: 2026, mes: 11 }]);
    const service = new HorariosService({ query } as unknown as DatabaseService);
    await expect(
      service.actualizarTurno(
        10,
        { fecha: '2026-12-01', codigoTurno: 'HN', horaInicio: '08:00', horaFin: '17:00' },
        1,
      ),
    ).rejects.toThrow('La fecha no pertenece al mes del rol.');
  });

  it('rechaza horas invertidas para turnos diurnos', async () => {
    const query = vi.fn().mockResolvedValue([{ regimen: 'CAS', anio: 2026, mes: 11 }]);
    const service = new HorariosService({ query } as unknown as DatabaseService);
    await expect(
      service.actualizarTurno(
        10,
        { fecha: '2026-11-01', codigoTurno: 'HN', horaInicio: '17:00', horaFin: '08:00' },
        1,
      ),
    ).rejects.toThrow('La hora de fin debe ser posterior a la hora de inicio.');
  });
});
