import AddOutlined from '@mui/icons-material/AddOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import WorkOutlineOutlined from '@mui/icons-material/WorkOutlineOutlined';
import { horariosApi } from '../api/horarios-api';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCurrentSession } from '../../auth/hooks/use-current-session';

type Turno = 'M' | 'T' | 'MT' | 'N' | 'HN' | 'VAC' | '';
type Regimen = 'NOMBRADO' | 'CAS' | 'LOCADOR';
type Personal = {
  id: number;
  personaId: number;
  nombre: string;
  regimen: Regimen;
  servicioArea?: string;
  turnos: Record<'M' | 'T' | 'N' | 'HN', Turno[]>;
};

const meses = [
  ['2026-11', 'Noviembre 2026'],
  ['2026-12', 'Diciembre 2026'],
  ['2027-01', 'Enero 2027'],
  ['2027-02', 'Febrero 2027'],
  ['2027-03', 'Marzo 2027'],
  ['2027-04', 'Abril 2027'],
  ['2027-05', 'Mayo 2027'],
  ['2027-06', 'Junio 2027'],
  ['2027-07', 'Julio 2027'],
  ['2027-08', 'Agosto 2027'],
  ['2027-09', 'Setiembre 2027'],
  ['2027-10', 'Octubre 2027'],
  ['2027-11', 'Noviembre 2027'],
  ['2027-12', 'Diciembre 2027'],
] as const;
const inicial: Personal[] = [];
const filasTurno: Array<'M' | 'T' | 'N' | 'HN'> = ['M', 'T', 'N', 'HN'];
const colorTurno: Record<Turno, string> = {
  '': 'transparent',
  M: 'transparent',
  T: 'transparent',
  MT: 'transparent',
  N: '#fff200',
  HN: 'transparent',
  VAC: '#fff',
};

function fechasEntre(desde: string, hasta: string): string[] {
  if (!desde || !hasta || desde > hasta) return [];
  const resultado: string[] = [];
  const cursor = new Date(`${desde}T12:00:00`);
  const final = new Date(`${hasta}T12:00:00`);
  while (cursor <= final) {
    resultado.push(
      `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`,
    );
    cursor.setDate(cursor.getDate() + 1);
  }
  return resultado;
}

export default function HorarioPreviewPage(): React.JSX.Element {
  const session = useCurrentSession();
  const puedeEditar = session.data?.permisos.includes('horarios.editar') ?? false;
  const [personal, setPersonal] = useState<Personal[]>(inicial);
  const [mesSeleccionado, setMesSeleccionado] = useState('2026-11');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [nuevoPersonaId, setNuevoPersonaId] = useState('');
  const [nuevoRegimen, setNuevoRegimen] = useState<Regimen>('CAS');
  const [celdaSeleccionada, setCeldaSeleccionada] = useState<{
    personaId: number;
    fila: 'M' | 'T' | 'N' | 'HN';
    dia: number;
  } | null>(null);
  const [turnoElegido, setTurnoElegido] = useState<Turno>('');
  const [horaInicioElegida, setHoraInicioElegida] = useState('');
  const [horaFinElegida, setHoraFinElegida] = useState('');
  const [vacacionesDesde, setVacacionesDesde] = useState('');
  const [vacacionesHasta, setVacacionesHasta] = useState('');
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [personaAEliminar, setPersonaAEliminar] = useState<Personal | null>(null);
  const [filtroServicio, setFiltroServicio] = useState('');
  const personasDisponibles = useQuery({
    queryKey: ['horario-personas-disponibles'],
    queryFn: horariosApi.personasDisponibles,
    staleTime: 0,
  });
  const [anioTexto = '2026', mesTexto = '11'] = mesSeleccionado.split('-');
  const anio = Number(anioTexto);
  const mesNumero = Number(mesTexto);
  const diasDelMes = Array.from(
    { length: new Date(anio, mesNumero, 0).getDate() },
    (_, index) => index + 1,
  );
  const diasSemana = diasDelMes.map((dia) => {
    const nombre = new Intl.DateTimeFormat('es-PE', { weekday: 'short' }).format(
      new Date(anio, mesNumero - 1, dia),
    );
    return (
      (
        { lun: 'L', mar: 'M', mié: 'M', jue: 'J', vie: 'V', sáb: 'S', dom: 'D' } as Record<
          string,
          string
        >
      )[nombre.slice(0, 3)] ?? ''
    );
  });
  const nombreMes = meses.find(([valor]) => valor === mesSeleccionado)?.[1] ?? mesSeleccionado;
  useEffect(() => {
    const cargar = puedeEditar
      ? horariosApi.prepararMes(mesSeleccionado).then(() => horariosApi.consultar(mesSeleccionado))
      : horariosApi.consultar(mesSeleccionado);
    void cargar
      .then((respuesta) => {
        setPersonal(
          respuesta.personas.map((persona) => {
            const turnos: Personal['turnos'] = {
              M: Array(31).fill(''),
              T: Array(31).fill(''),
              N: Array(31).fill(''),
              HN: Array(31).fill(''),
            };
            for (const turno of persona.turnos) {
              const dia = Number(turno.fecha.slice(-2)) - 1;
              if (dia >= 0 && dia < 31) {
                if (turno.codigoTurno === 'VAC') {
                  turnos.M[dia] = 'VAC';
                } else {
                  const fila =
                    persona.regimen === 'LOCADOR' && ['M', 'T', 'N'].includes(turno.codigoTurno)
                      ? (turno.codigoTurno as 'M' | 'T' | 'N')
                      : 'HN';
                  turnos[fila][dia] = turno.codigoTurno;
                }
              }
            }
            return {
              id: persona.horarioMensualPersonaId,
              personaId: persona.personaId,
              nombre: persona.nombre,
              regimen: persona.regimen as Regimen,
              ...(persona.servicioArea ? { servicioArea: persona.servicioArea } : {}),
              turnos,
            };
          }),
        );
      })
      .catch(() => undefined);
  }, [mesSeleccionado, puedeEditar]);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRegimen, setFiltroRegimen] = useState('');
  const servicios = [
    ...new Set(personal.map((persona) => persona.servicioArea).filter(Boolean)),
  ] as string[];
  const personalFiltrado = personal.filter(
    (persona) =>
      persona.nombre.toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()) &&
      (!filtroRegimen || persona.regimen === filtroRegimen) &&
      (!filtroServicio || persona.servicioArea === filtroServicio),
  );
  const totalCas = personal.filter((persona) => persona.regimen === 'CAS').length;
  const totalLocador = personal.filter((persona) => persona.regimen === 'LOCADOR').length;
  const totalNombrado = personal.filter((persona) => persona.regimen === 'NOMBRADO').length;
  const tarjetas: Array<{ label: string; value: number; color: string; icon: React.ReactNode }> = [
    {
      label: 'Total de personal',
      value: personal.length,
      color: '#e5f2fb',
      icon: <PeopleAltOutlined />,
    },
    { label: 'CAS', value: totalCas, color: '#eee8ff', icon: <WorkOutlineOutlined /> },
    { label: 'LOCADOR', value: totalLocador, color: '#ffe9ec', icon: <WorkOutlineOutlined /> },
    ...(totalNombrado
      ? [
          {
            label: 'NOMBRADO',
            value: totalNombrado,
            color: '#e7f6eb',
            icon: <WorkOutlineOutlined />,
          },
        ]
      : []),
  ];
  const seleccionarCelda = (personaId: number, fila: 'M' | 'T' | 'N' | 'HN', dia: number) => {
    const actual =
      personal.find((persona) => persona.id === personaId)?.turnos[fila][dia - 1] ?? '';
    setCeldaSeleccionada({ personaId, fila, dia });
    setTurnoElegido(actual);
    const fechaSeleccionada = `${mesSeleccionado}-${String(dia).padStart(2, '0')}`;
    setVacacionesDesde(fechaSeleccionada);
    setVacacionesHasta(fechaSeleccionada);
    setErrorGuardado(null);
    const defaults: Record<Turno, [string, string]> = {
      '': ['', ''],
      HN: ['08:00', '17:00'],
      M: ['07:00', '13:00'],
      T: ['13:00', '19:00'],
      MT: ['07:00', '19:00'],
      N: ['19:00', '07:00'],
      VAC: ['', ''],
    };
    const [inicio, fin] = defaults[actual];
    setHoraInicioElegida(inicio);
    setHoraFinElegida(fin);
  };
  const guardarTurno = async (turno = turnoElegido) => {
    if (!celdaSeleccionada) return;
    const fecha = `${mesSeleccionado}-${String(celdaSeleccionada.dia).padStart(2, '0')}`;
    const horaPorDefecto: Record<Turno, { horaInicio?: string; horaFin?: string }> = {
      '': {},
      HN: { horaInicio: '08:00', horaFin: '17:00' },
      M: { horaInicio: '07:00', horaFin: '13:00' },
      T: { horaInicio: '13:00', horaFin: '19:00' },
      MT: { horaInicio: '07:00', horaFin: '19:00' },
      N: { horaInicio: '19:00', horaFin: '07:00' },
      VAC: {},
    };
    const persona = personal.find((item) => item.id === celdaSeleccionada.personaId);
    const fechas = turno === 'VAC' ? fechasEntre(vacacionesDesde, vacacionesHasta) : [fecha];
    if (turno === 'VAC' && !fechas.length) {
      setErrorGuardado('La fecha final de vacaciones debe ser igual o posterior a la fecha inicial.');
      return;
    }
    if (persona?.id && !Number.isNaN(persona.id)) {
      try {
        for (const dia of fechas) {
          let idMensual = persona.id;
          if (dia.slice(0, 7) !== mesSeleccionado) {
            await horariosApi.prepararMes(dia.slice(0, 7));
            const otroMes = await horariosApi.consultar(dia.slice(0, 7));
            const personaOtroMes = otroMes.personas.find((item) => item.personaId === persona.personaId);
            if (!personaOtroMes) throw new Error(`La persona no está registrada en el rol de ${dia.slice(0, 7)}.`);
            idMensual = personaOtroMes.horarioMensualPersonaId;
          }
          if (turno === '') await horariosApi.eliminarTurno(idMensual, dia);
          else
            await horariosApi.guardarTurno(idMensual, {
              fecha: dia,
              codigoTurno: turno,
              ...(turno === 'VAC'
                ? {}
                : {
                    horaInicio: horaInicioElegida || horaPorDefecto[turno].horaInicio,
                    horaFin: horaFinElegida || horaPorDefecto[turno].horaFin,
                  }),
            });
        }
      } catch (error) {
        setErrorGuardado(
          error instanceof Error ? error.message : 'No se pudo guardar el cambio del horario.',
        );
        return;
      }
    }
    setPersonal((actual) =>
      actual.map((persona) => {
        if (persona.id !== celdaSeleccionada.personaId) return persona;
        const diasLocales = new Set(
          fechas
            .filter((dia) => dia.slice(0, 7) === mesSeleccionado)
            .map((dia) => Number(dia.slice(-2)) - 1),
        );
        const turnos = { ...persona.turnos };
        const filasActualizar =
          turno === 'VAC' && persona.regimen === 'LOCADOR'
            ? (['M'] as const)
            : ([celdaSeleccionada.fila] as const);
        for (const fila of filasActualizar) {
          turnos[fila] = persona.turnos[fila].map((actual, index) =>
            diasLocales.has(index) ? turno : actual,
          );
        }
        return { ...persona, turnos };
      }),
    );
    setErrorGuardado(null);
    setCeldaSeleccionada(null);
  };
  const agregarPersona = async () => {
    const personaId = Number(nuevoPersonaId);
    const personaSeleccionada = personasDisponibles.data?.find(
      (persona) => persona.personaId === personaId,
    );
    if (!personaSeleccionada) return;
    const nombre = `${personaSeleccionada.nombres} ${personaSeleccionada.apellidos}`;
    let id = Date.now();
    try {
      ({ horarioMensualPersonaId: id } = await horariosApi.agregarPersona(mesSeleccionado, {
        personaId,
        regimen: nuevoRegimen,
      }));
    } catch {
      /* permite continuar como borrador local si la API no está levantada */
    }
    setPersonal((actual) => [
      ...actual,
      {
        id,
        personaId,
        nombre,
        regimen: nuevoRegimen,
        turnos: {
          M: Array(31).fill(''),
          T: Array(31).fill(''),
          N: Array(31).fill(''),
          HN: Array(31).fill(''),
        },
      },
    ]);
    setNuevoPersonaId('');
    setNuevoRegimen('CAS');
    setDialogOpen(false);
  };
  const eliminarPersona = async (persona: Personal) => {
    try {
      await horariosApi.eliminarPersona(persona.id);
      setPersonal((actual) => actual.filter((item) => item.id !== persona.id));
      setPersonaAEliminar(null);
      setErrorGuardado(null);
    } catch (error) {
      setErrorGuardado(
        error instanceof Error ? error.message : 'No se pudo retirar a la persona del horario.',
      );
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#fff', color: '#111' }}>
      <Box sx={{ maxWidth: 1800, mx: 'auto', p: { xs: 1, md: 3 } }}>
        <Alert severity="success" icon={<InfoOutlined />} sx={{ mb: 2 }}>
          Formato institucional de rol mensual. Los cambios se guardan automáticamente en el
          sistema.
        </Alert>
        {errorGuardado && (
          <Alert severity="error" onClose={() => setErrorGuardado(null)} sx={{ mb: 2 }}>
            {errorGuardado}
          </Alert>
        )}
        <Paper elevation={0} sx={{ border: '1px solid #c9c9c9', overflow: 'hidden' }}>
          <Stack
            direction="row"
            sx={{ minHeight: 112, alignItems: 'center', borderBottom: '1px solid #c9c9c9' }}
          >
            <Box
              component="img"
              src="/branding/hospital-rezola-circular-transparent.png"
              alt="Hospital Rezola"
              sx={{ width: 82, height: 82, objectFit: 'contain', mx: 3 }}
            />
            <Typography
              sx={{
                flex: 1,
                textAlign: 'center',
                fontSize: { xs: 16, md: 25 },
                fontWeight: 900,
                pr: 4,
              }}
            >
              ROL DEL PERSONAL DEL AREA DE INFORMATICA CORRESPONDIENTE AL MES DE{' '}
              {nombreMes.toUpperCase()}
            </Typography>
          </Stack>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            sx={{ p: 2, bgcolor: '#f4f8fc' }}
          >
            {tarjetas.map(({ label, value, color, icon }) => (
              <Paper
                key={label}
                elevation={0}
                sx={{
                  flex: 1,
                  p: 1.5,
                  border: '1px solid #d9e4ef',
                  borderRadius: 3,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                }}
              >
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    bgcolor: color,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#076392',
                  }}
                >
                  {icon}
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    {label}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: '#076392' }}>
                    {value}
                  </Typography>
                </Box>
              </Paper>
            ))}
          </Stack>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            sx={{ p: 2, alignItems: { md: 'center' }, justifyContent: 'space-between' }}
          >
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <FormControl size="small" sx={{ minWidth: 155 }}>
                <InputLabel id="mes-label">Mes del rol</InputLabel>
                <Select
                  labelId="mes-label"
                  label="Mes del rol"
                  value={mesSeleccionado}
                  onChange={(event) => setMesSeleccionado(event.target.value)}
                >
                  {meses.map(([valor, etiqueta]) => (
                    <MenuItem key={valor} value={valor}>
                      {etiqueta}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                size="small"
                label="Buscar personal"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
              />
              <FormControl size="small" sx={{ minWidth: 145 }}>
                <InputLabel id="regimen-label">Régimen</InputLabel>
                <Select
                  labelId="regimen-label"
                  label="Régimen"
                  value={filtroRegimen}
                  onChange={(event) => setFiltroRegimen(event.target.value)}
                >
                  <MenuItem value="">Todos</MenuItem>
                  <MenuItem value="NOMBRADO">Nombrado</MenuItem>
                  <MenuItem value="CAS">CAS</MenuItem>
                  <MenuItem value="LOCADOR">Locador</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 190 }}>
                <InputLabel id="servicio-label">Servicio / Área</InputLabel>
                <Select
                  labelId="servicio-label"
                  label="Servicio / Área"
                  value={filtroServicio}
                  onChange={(event) => setFiltroServicio(event.target.value)}
                >
                  <MenuItem value="">Todos</MenuItem>
                  {servicios.map((servicio) => (
                    <MenuItem key={servicio} value={servicio}>
                      {servicio}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
            <Button
              variant="contained"
              startIcon={<AddOutlined />}
              onClick={() => setDialogOpen(true)}
              disabled={!puedeEditar}
            >
              Agregar personal
            </Button>
          </Stack>
          <Stack direction="row" spacing={1.5} sx={{ px: 2, pb: 1, alignItems: 'center' }}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                bgcolor: '#e5f2fb',
                display: 'grid',
                placeItems: 'center',
                color: '#076392',
              }}
            >
              <CalendarMonthOutlined />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800 }}>Resultados del horario</Typography>
              <Typography variant="body2" color="text.secondary">
                Mostrando {personalFiltrado.length} registros
              </Typography>
            </Box>
          </Stack>
          <Box sx={{ overflowX: 'auto' }}>
            <Box
              component="table"
              aria-label="Rol institucional mensual"
              sx={{
                borderCollapse: 'collapse',
                minWidth: 1500,
                width: '100%',
                tableLayout: 'fixed',
                '& th, & td': { border: '1px solid #111', p: 0, fontSize: 12 },
                '& th': { fontWeight: 900 },
              }}
            >
              <colgroup>
                <col style={{ width: 42 }} />
                <col style={{ width: 230 }} />
                <col style={{ width: 72 }} />
                <col style={{ width: 52 }} />
                {diasDelMes.map((dia) => (
                  <col key={dia} style={{ width: 38 }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2}>ITEM</th>
                  <th rowSpan={2} style={{ background: '#ffff00', textAlign: 'left', padding: 7 }}>
                    APELLIDOS Y NOMBRES
                  </th>
                  <th rowSpan={2}>REGIMEN</th>
                  <th>FECHA</th>
                  {diasDelMes.map((dia) => (
                    <th
                      key={dia}
                      style={{ background: diasSemana[dia - 1] === 'D' ? '#f33' : '#e9e9e9' }}
                    >
                      {dia}
                    </th>
                  ))}
                </tr>
                <tr>
                  <th>TURNO</th>
                  {diasDelMes.map((dia) => (
                    <th
                      key={dia}
                      style={{ background: diasSemana[dia - 1] === 'D' ? '#f33' : '#e9e9e9' }}
                    >
                      {diasSemana[dia - 1]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {personalFiltrado.map((persona, personIndex) => {
                  const filas =
                    persona.regimen === 'LOCADOR' ? filasTurno.slice(0, 3) : (['HN'] as const);
                  return filas.map((fila, filaIndex) => (
                    <tr key={`${persona.id}-${fila}`}>
                      {filaIndex === 0 && (
                        <>
                          <td rowSpan={filas.length} style={{ textAlign: 'center' }}>
                            {personIndex + 1}
                          </td>
                          <td rowSpan={filas.length} style={{ padding: 6, fontWeight: 700 }}>
                            <Stack
                              direction="row"
                              sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
                            >
                              <span>{persona.nombre}</span>
                              <Button
                                size="small"
                                color="error"
                                disabled={!puedeEditar}
                                title={`Retirar ${persona.nombre} de este mes`}
                                onClick={() => setPersonaAEliminar(persona)}
                                sx={{ minWidth: 28, p: 0.25 }}
                              >
                                <DeleteOutlineOutlined fontSize="small" />
                              </Button>
                            </Stack>
                          </td>
                          <td rowSpan={filas.length} style={{ textAlign: 'center', fontSize: 11 }}>
                            {persona.regimen}
                          </td>
                        </>
                      )}
                      <th style={{ background: '#f5f5f5', height: 20 }}>{fila}</th>
                      {diasDelMes.map((dia) => {
                        const turno = persona.turnos[fila][dia - 1] ?? '';
                        const turnoVisible =
                            turno === 'VAC' && fila !== 'M'
                            ? ''
                            : turno;
                        return (
                          <td
                            key={dia}
                            onClick={() => puedeEditar && seleccionarCelda(persona.id, fila, dia)}
                            style={{
                              height: 20,
                              textAlign: 'center',
                              cursor: puedeEditar ? 'pointer' : 'default',
                              background: colorTurno[turnoVisible],
                              fontWeight: turnoVisible === 'N' || turnoVisible === 'MT' ? 900 : 700,
                              fontSize: turnoVisible === 'VAC' ? 10 : undefined,
                              whiteSpace: 'nowrap',
                            }}
                            title={turnoVisible === 'VAC' ? 'Vacaciones' : undefined}
                          >
                            {turnoVisible === 'VAC' ? 'VAC' : turnoVisible}
                          </td>
                        );
                      })}
                    </tr>
                  ));
                })}
              </tbody>
            </Box>
          </Box>
          <Stack
            direction="row"
            sx={{ gap: 3, flexWrap: 'wrap', p: 2, borderTop: '1px solid #111', fontSize: 13 }}
          >
            <span>
              <b>M</b> = MAÑANA · 7:00AM - 1:00PM
            </span>
            <span>
              <b>T</b> = TARDE · 1:00PM - 7:00PM
            </span>
            <span>
              <b>N</b> = NOCHE · 7:00PM - 7:00AM
            </span>
            <span>
              <b>HN</b> = HORARIO NORMAL · 08:00AM - 05:00PM
            </span>
          </Stack>
        </Paper>
      </Box>
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Agregar personal al horario</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select
              autoFocus
              label="Personal registrado"
              value={nuevoPersonaId}
              disabled={personasDisponibles.isPending || personasDisponibles.isError}
              slotProps={{
                select: {
                  displayEmpty: true,
                  renderValue: (selected: unknown) => {
                  const id = String(selected ?? '');
                  if (!id) return 'Seleccione una persona';
                  const persona = personasDisponibles.data?.find(
                    (item) => String(item.personaId) === id,
                  );
                  return persona ? `${persona.apellidos}, ${persona.nombres}` : 'Persona seleccionada';
                  },
                },
              }}
              onChange={(event) => {
                const value = event.target.value;
                setNuevoPersonaId(value);
                const person = personasDisponibles.data?.find((item) => item.personaId === Number(value));
                const regimen = person?.regimenLaboral;
                if (regimen) setNuevoRegimen(regimen);
              }}
            >
              {personasDisponibles.isPending ? (
                <MenuItem value="">Cargando personas…</MenuItem>
              ) : personasDisponibles.isError ? (
                <MenuItem value="">No se pudo cargar el personal</MenuItem>
              ) : (
                <>
                  <MenuItem value="">Seleccione una persona</MenuItem>
                  {(personasDisponibles.data ?? []).map((persona) => (
                      <MenuItem
                        key={persona.personaId}
                        value={String(persona.personaId)}
                        onClick={() => {
                          setNuevoPersonaId(String(persona.personaId));
                          const regimen = persona.regimenLaboral;
                          if (regimen) setNuevoRegimen(regimen);
                        }}
                      >
                        {persona.apellidos}, {persona.nombres}
                      </MenuItem>
                    ))}
                  {(personasDisponibles.data ?? []).length === 0 && (
                    <MenuItem value="">No hay personas con cuenta activa registradas</MenuItem>
                  )}
                </>
              )}
            </TextField>
            {personasDisponibles.isError && (
              <Alert severity="error">
                No fue posible cargar el personal registrado. Cierra y vuelve a abrir este cuadro.
              </Alert>
            )}
            <FormControl fullWidth>
              <InputLabel id="nuevo-regimen-label">Régimen</InputLabel>
              <Select
                labelId="nuevo-regimen-label"
                label="Régimen"
                value={nuevoRegimen}
                onChange={(event) => setNuevoRegimen(event.target.value as Regimen)}
              >
                <MenuItem value="NOMBRADO">Nombrado</MenuItem>
                <MenuItem value="CAS">CAS</MenuItem>
                <MenuItem value="LOCADOR">Locador</MenuItem>
              </Select>
            </FormControl>
            <Typography variant="caption" color="text.secondary">
              Después de agregarlo, selecciona cualquier día para elegir su horario.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            startIcon={<SaveOutlined />}
            onClick={agregarPersona}
            disabled={!nuevoPersonaId}
          >
            Agregar al horario
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(celdaSeleccionada)}
        onClose={() => setCeldaSeleccionada(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Asignar horario</DialogTitle>
        <DialogContent>
          {errorGuardado && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorGuardado}
            </Alert>
          )}
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel id="turno-label">Régimen de horario</InputLabel>
            <Select
              labelId="turno-label"
              label="Régimen de horario"
              value={turnoElegido}
              onChange={(event) => setTurnoElegido(event.target.value as Turno)}
            >
              <MenuItem value="">Sin asignar</MenuItem>
              <MenuItem value="HN">HN — Horario normal</MenuItem>
              <MenuItem value="M">M — Mañana</MenuItem>
              <MenuItem value="T">T — Tarde</MenuItem>
              <MenuItem value="MT">MT — Mañana y tarde</MenuItem>
              <MenuItem value="N">N — Noche</MenuItem>
              <MenuItem value="VAC">Vacaciones</MenuItem>
            </Select>
          </FormControl>
          {turnoElegido === 'VAC' && (
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Vacaciones desde"
                value={vacacionesDesde}
                onChange={(event) => setVacacionesDesde(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Vacaciones hasta"
                value={vacacionesHasta}
                onChange={(event) => setVacacionesHasta(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>
          )}
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <TextField
              fullWidth
              size="small"
              type="time"
              label="Hora inicio"
              value={horaInicioElegida}
              onChange={(event) => setHoraInicioElegida(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              disabled={!turnoElegido || turnoElegido === 'VAC'}
            />
            <TextField
              fullWidth
              size="small"
              type="time"
              label="Hora fin"
              value={horaFinElegida}
              onChange={(event) => setHoraFinElegida(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              disabled={!turnoElegido || turnoElegido === 'VAC'}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="error" onClick={() => void guardarTurno('')} disabled={!celdaSeleccionada}>
            Eliminar asignación
          </Button>
          <Button onClick={() => setCeldaSeleccionada(null)}>Cancelar</Button>
          <Button variant="contained" onClick={() => void guardarTurno()}>
            Guardar horario
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(personaAEliminar)}
        onClose={() => setPersonaAEliminar(null)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="retirar-persona-title"
      >
        <DialogTitle id="retirar-persona-title">Retirar persona del horario</DialogTitle>
        <DialogContent>
          <Typography>
            ¿Deseas retirar a <b>{personaAEliminar?.nombre}</b> solamente de {nombreMes}?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            No se eliminará a la persona ni sus asignaciones organizacionales.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPersonaAEliminar(null)}>Cancelar</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => personaAEliminar && void eliminarPersona(personaAEliminar)}
          >
            Retirar del mes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
