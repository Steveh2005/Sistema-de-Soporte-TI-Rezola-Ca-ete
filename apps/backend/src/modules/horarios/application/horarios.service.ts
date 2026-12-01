import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';

type Regimen = 'NOMBRADO' | 'CAS' | 'LOCADOR';
type HorarioRow = {
  horarioMensualPersonaId: number;
  personaId: number;
  nombre: string;
  regimen: Regimen;
  unidadOrganizacionalId: number | null;
  servicioArea: string | null;
  fecha: string | null;
  codigoTurno: string | null;
  horaInicio: string | null;
  horaFin: string | null;
};
type HorarioPersona = {
  horarioMensualPersonaId: number;
  personaId: number;
  nombre: string;
  regimen: Regimen;
  unidadOrganizacionalId: number | null;
  servicioArea: string | null;
  turnos: Array<{
    fecha: string;
    codigoTurno: string;
    horaInicio: string | null;
    horaFin: string | null;
  }>;
};
type PersonaDisponibleHorario = {
  personaId: number;
  nombres: string;
  apellidos: string;
  regimenLaboral: Regimen | null;
};
const compatibles: Record<Regimen, string[]> = {
  NOMBRADO: ['HN', 'M', 'T', 'MT', 'N', 'VAC'],
  CAS: ['HN', 'M', 'T', 'MT', 'N', 'VAC'],
  LOCADOR: ['HN', 'M', 'T', 'MT', 'N', 'VAC'],
};

@Injectable()
export class HorariosService {
  constructor(private readonly db: DatabaseService) {}

  async personasDisponibles() {
    return this.db.query<PersonaDisponibleHorario>(
      `SELECT p.persona_id AS personaId,p.nombres,p.apellidos,p.regimen_laboral AS regimenLaboral
       FROM org.persona p
       INNER JOIN seg.cuenta_usuario c ON c.persona_id=p.persona_id AND c.estado='ACTIVA'
       WHERE p.estado='ACTIVO'
       ORDER BY p.apellidos,p.nombres;`,
    );
  }

  async consultar(mes: string, regimen?: string, unidadOrganizacionalId?: number) {
    const match = /^(\d{4})-(\d{2})$/.exec(mes);
    if (!match) throw new BadRequestException('El mes debe tener formato YYYY-MM.');
    const [anio, numeroMes] = [Number(match[1]), Number(match[2])];
    const rows = await this.db.query<HorarioRow>(
      `
      SELECT hmp.horario_mensual_persona_id AS horarioMensualPersonaId, hmp.persona_id AS personaId,
             CONCAT(p.nombres, ' ', p.apellidos) AS nombre, hmp.regimen AS regimen,
             hmp.unidad_organizacional_id AS unidadOrganizacionalId, u.nombre_oficial AS servicioArea,
             CONVERT(char(10), ht.fecha, 23) AS fecha, ht.codigo_turno AS codigoTurno,
             CONVERT(char(5), ht.hora_inicio, 108) AS horaInicio, CONVERT(char(5), ht.hora_fin, 108) AS horaFin
      FROM cfg.horario_mensual_persona hmp
      JOIN cfg.horario_mensual hm ON hm.horario_mensual_id = hmp.horario_mensual_id
      JOIN org.persona p ON p.persona_id = hmp.persona_id
      LEFT JOIN org.unidad_organizacional u ON u.unidad_organizacional_id = hmp.unidad_organizacional_id
      LEFT JOIN cfg.horario_turno_persona ht ON ht.horario_mensual_persona_id = hmp.horario_mensual_persona_id
      WHERE hm.anio = @0 AND hm.mes = @1 AND (@2 IS NULL OR hmp.regimen = @2)
        AND (@3 IS NULL OR hmp.unidad_organizacional_id = @3)
      ORDER BY p.apellidos, p.nombres, ht.fecha`,
      [anio, numeroMes, regimen ?? null, unidadOrganizacionalId ?? null],
    );
    return { mes, personas: this.agrupar(rows) };
  }

  async prepararMes(mes: string) {
    const [anio, numeroMes] = this.validarMes(mes);
    const fechaAnterior = new Date(anio, numeroMes - 2, 1);
    const anioAnterior = fechaAnterior.getFullYear();
    const mesAnterior = fechaAnterior.getMonth() + 1;
    return this.db.transaction(async (runner) => {
      await runner.query(
        `IF NOT EXISTS (SELECT 1 FROM cfg.horario_mensual WHERE anio=@0 AND mes=@1) INSERT cfg.horario_mensual(anio,mes,nombre) VALUES(@0,@1,@2)`,
        [anio, numeroMes, `${anio}-${String(numeroMes).padStart(2, '0')}`],
      );
      const result = await runner.query(
        `INSERT cfg.horario_mensual_persona(horario_mensual_id,persona_id,regimen,unidad_organizacional_id)
         SELECT actual.horario_mensual_id, anterior.persona_id, anterior.regimen, anterior.unidad_organizacional_id
         FROM cfg.horario_mensual anteriorMes
         JOIN cfg.horario_mensual_persona anterior ON anterior.horario_mensual_id=anteriorMes.horario_mensual_id
         JOIN cfg.horario_mensual actual ON actual.anio=@0 AND actual.mes=@1
         WHERE anteriorMes.anio=@2 AND anteriorMes.mes=@3
           AND NOT EXISTS (SELECT 1 FROM cfg.horario_mensual_persona existente WHERE existente.horario_mensual_id=actual.horario_mensual_id AND existente.persona_id=anterior.persona_id);
         SELECT @@ROWCOUNT AS copiados;`,
        [anio, numeroMes, anioAnterior, mesAnterior],
      );
      return { mes, personasCopiadas: Number(result[0]?.copiados ?? 0) };
    });
  }

  async eliminarPersona(id: number) {
    return this.db.transaction(async (runner) => {
      const existe = await runner.query(
        `SELECT horario_mensual_persona_id FROM cfg.horario_mensual_persona WHERE horario_mensual_persona_id=@0`,
        [id],
      );
      if (!existe.length) throw new NotFoundException('La persona no está en el rol de este mes.');
      await runner.query(
        `DELETE FROM cfg.horario_turno_persona WHERE horario_mensual_persona_id=@0`,
        [id],
      );
      await runner.query(
        `DELETE FROM cfg.horario_mensual_persona WHERE horario_mensual_persona_id=@0`,
        [id],
      );
      return { eliminado: true };
    });
  }

  async agregarPersona(
    mes: string,
    input: {
      personaId?: number;
      nombres?: string;
      apellidos?: string;
      regimen?: Regimen;
      unidadOrganizacionalId?: number;
    },
  ) {
    const [anio, numeroMes] = this.validarMes(mes);
    return this.db.transaction(async (runner) => {
      await runner.query(
        `IF NOT EXISTS (SELECT 1 FROM cfg.horario_mensual WHERE anio=@0 AND mes=@1) INSERT cfg.horario_mensual(anio,mes,nombre) VALUES(@0,@1,@2)`,
        [anio, numeroMes, `${anio}-${String(numeroMes).padStart(2, '0')}`],
      );
      const horario = await runner.query(
        `SELECT horario_mensual_id FROM cfg.horario_mensual WHERE anio=@0 AND mes=@1`,
        [anio, numeroMes],
      );
      let personaId = input.personaId;
      if (!personaId) {
        throw new BadRequestException('Seleccione una persona registrada en Organización.');
      }
      const existe = await runner.query(
        `SELECT horario_mensual_persona_id FROM cfg.horario_mensual_persona WHERE horario_mensual_id=@0 AND persona_id=@1`,
        [horario[0].horario_mensual_id, personaId],
      );
      if (existe.length) throw new ConflictException('La persona ya está en el rol de ese mes.');
      const persona = (await runner.query(
        `SELECT p.persona_id AS personaId,p.regimen_laboral AS regimenLaboral
         FROM org.persona p
         INNER JOIN seg.cuenta_usuario c ON c.persona_id=p.persona_id AND c.estado='ACTIVA'
         WHERE p.persona_id=@0 AND p.estado='ACTIVO'`,
        [personaId],
      )) as Array<{ personaId: number; regimenLaboral: Regimen | null }>;
      if (!persona.length)
        throw new NotFoundException('La persona no existe, está inactiva o no tiene una cuenta activa.');
      const personaActiva = persona[0]!;
      const regimen = input.regimen ?? personaActiva.regimenLaboral;
      if (!regimen) throw new BadRequestException('La persona no tiene régimen laboral registrado.');
      const asignacionVigente = await runner.query(
        `SELECT TOP 1 unidad_organizacional_id AS unidadOrganizacionalId
         FROM org.asignacion_organizacional_persona
         WHERE persona_id=@0
           AND vigente_desde <= SYSUTCDATETIME()
           AND (vigente_hasta IS NULL OR vigente_hasta > SYSUTCDATETIME())
         ORDER BY vigente_desde DESC`,
        [personaId],
      );
      const unidadOrganizacionalId =
        input.unidadOrganizacionalId ?? asignacionVigente[0]?.unidadOrganizacionalId ?? null;
      const inserted = await runner.query(
        `INSERT cfg.horario_mensual_persona(horario_mensual_id,persona_id,regimen,unidad_organizacional_id) OUTPUT INSERTED.horario_mensual_persona_id VALUES(@0,@1,@2,@3)`,
        [
          horario[0].horario_mensual_id,
          personaId,
          regimen,
          unidadOrganizacionalId,
        ],
      );
      return { horarioMensualPersonaId: inserted[0].horario_mensual_persona_id };
    });
  }

  async actualizarTurno(
    id: number,
    input: { fecha: string; codigoTurno: string; horaInicio?: string; horaFin?: string },
    cuentaId: number,
  ) {
    const persona = await this.db.query<{ regimen: Regimen; anio: number; mes: number }>(
      'SELECT hmp.regimen,hm.anio,hm.mes FROM cfg.horario_mensual_persona hmp JOIN cfg.horario_mensual hm ON hm.horario_mensual_id=hmp.horario_mensual_id WHERE hmp.horario_mensual_persona_id=@0',
      [id],
    );
    const personaRow = persona[0];
    if (!personaRow) throw new NotFoundException('La persona no está en el rol.');
    if (!compatibles[personaRow.regimen].includes(input.codigoTurno))
      throw new BadRequestException('El turno no corresponde al régimen de la persona.');
    const fecha = /^\d{4}-(\d{2})-(\d{2})$/.exec(input.fecha);
    if (
      !fecha ||
      Number(fecha[1]) !== personaRow.mes ||
      Number(input.fecha.slice(0, 4)) !== personaRow.anio
    )
      throw new BadRequestException('La fecha no pertenece al mes del rol.');
    if (input.codigoTurno !== 'VAC' && (!input.horaInicio || !input.horaFin))
      throw new BadRequestException('Las horas son obligatorias para este turno.');
    if (
      input.codigoTurno !== 'VAC' &&
      input.codigoTurno !== 'N' &&
      input.horaInicio! >= input.horaFin!
    )
      throw new BadRequestException('La hora de fin debe ser posterior a la hora de inicio.');
    const horaInicio = input.codigoTurno === 'VAC' ? null : (input.horaInicio ?? null);
    const horaFin = input.codigoTurno === 'VAC' ? null : (input.horaFin ?? null);
    await this.db.query(
      `MERGE cfg.horario_turno_persona AS destino USING (SELECT @0 horario_mensual_persona_id, CAST(@1 AS date) fecha) AS origen ON destino.horario_mensual_persona_id=origen.horario_mensual_persona_id AND destino.fecha=origen.fecha WHEN MATCHED THEN UPDATE SET codigo_turno=@2,hora_inicio=@3,hora_fin=@4,actualizado_en=SYSUTCDATETIME(),actualizado_por_cuenta_id=@5 WHEN NOT MATCHED THEN INSERT(horario_mensual_persona_id,fecha,codigo_turno,hora_inicio,hora_fin,actualizado_por_cuenta_id) VALUES(@0,@1,@2,@3,@4,@5);`,
      [id, input.fecha, input.codigoTurno, horaInicio, horaFin, cuentaId],
    );
    return { guardado: true };
  }

  async eliminarTurno(id: number, fecha: string, cuentaId: number) {
    const persona = await this.db.query<{ anio: number; mes: number }>(
      'SELECT hm.anio,hm.mes FROM cfg.horario_mensual_persona hmp JOIN cfg.horario_mensual hm ON hm.horario_mensual_id=hmp.horario_mensual_id WHERE hmp.horario_mensual_persona_id=@0',
      [id],
    );
    const row = persona[0];
    if (!row) throw new NotFoundException('La persona no está en el rol.');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
      Number(fecha.slice(0, 4)) !== row.anio ||
      Number(fecha.slice(5, 7)) !== row.mes
    )
      throw new BadRequestException('La fecha no pertenece al mes del rol.');
    await this.db.query(
      'DELETE FROM cfg.horario_turno_persona WHERE horario_mensual_persona_id=@0 AND fecha=@1',
      [id, fecha],
    );
    void cuentaId;
    return { eliminado: true };
  }

  private validarMes(mes: string): [number, number] {
    const match = /^(\d{4})-(\d{2})$/.exec(mes);
    if (!match) throw new BadRequestException('El mes debe tener formato YYYY-MM.');
    const numero = Number(match[2]);
    if (numero < 1 || numero > 12) throw new BadRequestException('Mes inválido.');
    return [Number(match[1]), numero];
  }
  private agrupar(rows: HorarioRow[]): HorarioPersona[] {
    const map = new Map<number, HorarioPersona>();
    for (const row of rows) {
      let item = map.get(row.horarioMensualPersonaId);
      if (!item) {
        item = {
          horarioMensualPersonaId: row.horarioMensualPersonaId,
          personaId: row.personaId,
          nombre: row.nombre,
          regimen: row.regimen,
          unidadOrganizacionalId: row.unidadOrganizacionalId,
          servicioArea: row.servicioArea,
          turnos: [],
        };
        map.set(row.horarioMensualPersonaId, item);
      }
      if (row.fecha && row.codigoTurno)
        item.turnos.push({
          fecha: row.fecha,
          codigoTurno: row.codigoTurno,
          horaInicio: row.horaInicio,
          horaFin: row.horaFin,
        });
    }
    return [...map.values()];
  }
}
