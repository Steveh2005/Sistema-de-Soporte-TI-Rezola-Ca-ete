import AddOutlined from '@mui/icons-material/AddOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import PublishOutlined from '@mui/icons-material/PublishOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import {
  Alert,
  Box,
  Button,
  Chip,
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
  Tooltip,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';

type Turno = 'M' | 'T' | 'N' | 'HN' | 'VAC' | 'DESC' | 'M/T' | '';

type Personal = {
  id: number;
  nombre: string;
  cargo: string;
  regimen: 'CAS' | 'LOCADOR';
  turnos: Turno[];
};

const dias = Array.from({ length: 30 }, (_, index) => index + 1);
const rol = (mt: number[], n: number[] = [], vac: number[] = []): Turno[] =>
  dias.map((dia) =>
    vac.includes(dia) ? 'VAC' : n.includes(dia) ? 'N' : mt.includes(dia) ? 'M/T' : '',
  );
const hn = (asignados: number[]): Turno[] =>
  dias.map((dia) => (asignados.includes(dia) ? 'HN' : ''));
const inicial: Personal[] = [
  {
    id: 1,
    nombre: 'Ítalo Gutiérrez Guerra',
    cargo: 'Personal de informática',
    regimen: 'CAS',
    turnos: rol([2, 4, 6, 11, 14, 18, 19, 22, 25, 26], [8, 16, 23, 29]),
  },
  {
    id: 2,
    nombre: 'Gustavo Huamán Rivera',
    cargo: 'Personal de informática',
    regimen: 'CAS',
    turnos: rol([4, 10, 12, 14, 17, 19, 21, 24, 26, 30], [7, 15, 22, 28]),
  },
  {
    id: 3,
    nombre: 'Max Espinoza Bocangel',
    cargo: 'Personal de informática',
    regimen: 'CAS',
    turnos: rol(
      [2, 4, 6, 9, 11],
      [6, 13],
      dias.filter((dia) => dia >= 14),
    ),
  },
  {
    id: 4,
    nombre: 'Jean Lara Levano',
    cargo: 'Personal de informática',
    regimen: 'CAS',
    turnos: rol([3, 4, 8, 10, 12, 17, 18], [5, 14, 19, 30], [21, 22, 23, 24, 25, 26, 27, 28]),
  },
  {
    id: 5,
    nombre: 'Brayan García Centeno',
    cargo: 'Personal de informática',
    regimen: 'CAS',
    turnos: rol([3, 7, 9, 11, 15, 17, 23, 24, 25, 29], [4, 12, 20, 27]),
  },
  {
    id: 6,
    nombre: 'José Fajardo Palomino',
    cargo: 'Personal de informática',
    regimen: 'CAS',
    turnos: rol([2, 7, 10, 14, 16, 18, 23, 25, 28, 30], [3, 11, 21, 26]),
  },
  {
    id: 7,
    nombre: 'Fernando Sánchez Candela',
    cargo: 'Personal de informática',
    regimen: 'LOCADOR',
    turnos: rol([2, 5, 7, 13, 15, 16, 21, 23, 28, 29], [3, 10, 18, 25]),
  },
  {
    id: 8,
    nombre: 'Pandia Coaquira Nilton Johan',
    cargo: 'Personal de informática',
    regimen: 'LOCADOR',
    turnos: rol([4, 5, 8, 11, 19, 20, 22, 26, 27, 28], [2, 9, 17, 24]),
  },
  ...['Óscar Palomino García', 'Rafael Cruz Chamorro', 'Francis Paucár Díaz'].map(
    (nombre, index) => ({
      id: 9 + index,
      nombre,
      cargo: 'Personal de informática',
      regimen: 'CAS' as const,
      turnos: hn([2, 3, 4, 5, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 28, 29, 30]),
    }),
  ),
  ...['Johann Chancasampa Orteg', 'Alonso García García'].map((nombre, index) => ({
    id: 12 + index,
    nombre,
    cargo: 'Personal de informática',
    regimen: 'LOCADOR' as const,
    turnos: hn([2, 3, 4, 5, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 28, 29, 30]),
  })),
];

const siguienteTurno: Record<Turno, Turno> = {
  '': 'M',
  M: 'T',
  T: 'N',
  N: 'HN',
  HN: 'VAC',
  VAC: 'DESC',
  DESC: 'M/T',
  'M/T': '',
};
const colorTurno: Record<Turno, string> = {
  '': 'transparent',
  M: '#e9f4fc',
  T: '#fff3d6',
  N: '#fff200',
  HN: '#e7f5ec',
  VAC: '#fce0e4',
  DESC: '#f2f4f7',
  'M/T': '#e9ddff',
};

export default function HorarioPreviewPage(): React.JSX.Element {
  const [personal, setPersonal] = useState(inicial);
  const [mes, setMes] = useState('Septiembre');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtroCargo, setFiltroCargo] = useState('');
  const [filtroRegimen, setFiltroRegimen] = useState('');
  const totalTurnos = useMemo(
    () => personal.reduce((total, persona) => total + persona.turnos.filter(Boolean).length, 0),
    [personal],
  );

  const cambiarTurno = (personaId: number, dia: number) => {
    setPersonal((actual) =>
      actual.map((persona) =>
        persona.id !== personaId
          ? persona
          : {
              ...persona,
              turnos: persona.turnos.map((turno, index) =>
                index === dia - 1 ? siguienteTurno[turno] : turno,
              ),
            },
      ),
    );
  };

  const personalFiltrado = personal.filter(
    (persona) =>
      persona.nombre.toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()) &&
      (!filtroCargo || persona.cargo === filtroCargo) &&
      (!filtroRegimen || persona.regimen === filtroRegimen),
  );
  const cargos = [...new Set(personal.map((persona) => persona.cargo))];
  const diasSemana =
    mes === 'Octubre' ? ['J', 'V', 'S', 'D', 'L', 'M', 'M'] : ['M', 'M', 'J', 'V', 'S', 'D', 'L'];
  const etiquetasSemana =
    mes === 'Octubre'
      ? ['Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar', 'Mié']
      : ['Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom', 'Lun'];
  const indicadores = [
    ['Personal registrado', String(personal.length), '#e8edff'],
    ['Turnos programados', String(totalTurnos), '#e5f7ef'],
    [
      'Turnos nocturnos',
      String(personal.flatMap((item) => item.turnos).filter((turno) => turno === 'N').length),
      '#fff0e0',
    ],
    [
      'Días de vacaciones',
      String(personal.flatMap((item) => item.turnos).filter((turno) => turno === 'VAC').length),
      '#f3eaff',
    ],
  ];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f7fb', display: 'flex', color: '#1d2941' }}>
      <Box
        component="aside"
        sx={{
          display: { xs: 'none', lg: 'flex' },
          width: 248,
          minHeight: '100vh',
          px: 2,
          py: 3,
          flexDirection: 'column',
          bgcolor: '#111e3b',
          color: 'white',
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 6 }}>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 1.5,
              display: 'grid',
              placeItems: 'center',
              bgcolor: '#5867ee',
              fontSize: 25,
            }}
          >
            ✳
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 800 }}>UEI · Sistema</Typography>
            <Typography variant="caption" sx={{ color: '#a9b7d3' }}>
              Estadística e Informática
            </Typography>
          </Box>
        </Stack>
        <Typography
          variant="overline"
          sx={{ color: '#8594b6', fontWeight: 800, letterSpacing: 1.4, px: 1 }}
        >
          Administración
        </Typography>
        <Button
          startIcon={<CalendarMonthOutlined />}
          sx={{
            mt: 1,
            justifyContent: 'flex-start',
            color: 'white',
            bgcolor: '#334a82',
            py: 1.2,
            fontWeight: 700,
          }}
        >
          Gestión de horarios
        </Button>
        <Button sx={{ mt: 0.5, justifyContent: 'flex-start', color: '#a9b7d3' }}>
          Personal ({personal.length} registrados)
        </Button>
        <Box
          sx={{
            mt: 'auto',
            p: 1.75,
            border: '1px solid #314265',
            borderRadius: 2,
            bgcolor: '#182849',
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            ▣ Modo demostración
          </Typography>
          <Typography
            variant="caption"
            sx={{ display: 'block', mt: 1, color: '#b6c2da', lineHeight: 1.5 }}
          >
            Los nombres, turnos y registros de esta página son ficticios. Los cambios solo se
            guardan en este navegador.
          </Typography>
        </Box>
        <Box sx={{ pt: 2, mt: 2, borderTop: '1px solid #314265' }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            JU · Jefe de la Unidad
          </Typography>
          <Typography variant="caption" sx={{ color: '#a9b7d3' }}>
            Administrador de horarios
          </Typography>
        </Box>
      </Box>
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: { xs: 2, md: 4 } }}>
        <Box sx={{ maxWidth: 1600, mx: 'auto' }}>
          <Alert severity="info" icon={<InfoOutlined />} sx={{ mb: 2 }}>
            Vista previa sin persistencia. Los cambios se mantienen solo mientras esta página esté
            abierta; el control de acceso exclusivo para Jefe UEI requiere aprobación funcional y de
            seguridad v1.1.
          </Alert>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            sx={{ mb: 3, justifyContent: 'space-between', alignItems: { md: 'center' } }}
          >
            <Box>
              <Typography
                variant="overline"
                sx={{ color: '#4d63d9', fontWeight: 800, letterSpacing: 1.5 }}
              >
                Control de turnos · 2026
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 800 }}>
                Programación mensual de personal
              </Typography>
              <Typography color="text.secondary">
                Organiza, edita y consulta los turnos de ingenieros, técnicos y practicantes.
              </Typography>
            </Box>
          </Stack>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', xl: 'repeat(4, 1fr)' },
              gap: 2,
              mb: 3,
            }}
          >
            {indicadores.map(([titulo, valor, color]) => (
              <Paper
                key={titulo}
                elevation={0}
                sx={{
                  p: 2.5,
                  borderRadius: 2.5,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                    {titulo}
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 800 }}>
                    {valor}
                  </Typography>
                </Box>
                <Box
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: 1.5,
                    bgcolor: color,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#4057d8',
                  }}
                >
                  <CalendarMonthOutlined />
                </Box>
              </Paper>
            ))}
          </Box>
          <Paper
            elevation={0}
            sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, border: '1px solid #e4e9f2' }}
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={2}
              sx={{ mb: 3, justifyContent: 'space-between', alignItems: { md: 'center' } }}
            >
              <Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <CalendarMonthOutlined color="primary" />
                  <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                    Propuesta de módulo
                  </Typography>
                </Stack>
                <Typography variant="h6" sx={{ color: '#1d2941', fontWeight: 800 }}>
                  Rol de turnos — {mes.toLocaleLowerCase()} 2026
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  Haga clic en una celda para asignar o modificar el turno del trabajador.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <FormControl size="small" sx={{ minWidth: 140 }}>
                  <InputLabel id="mes-label">Mes</InputLabel>
                  <Select
                    labelId="mes-label"
                    label="Mes"
                    value={mes}
                    onChange={(event) => setMes(event.target.value)}
                  >
                    {['Agosto', 'Septiembre', 'Octubre'].map((opcion) => (
                      <MenuItem key={opcion} value={opcion}>
                        {opcion}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Button
                  variant="outlined"
                  startIcon={<AddOutlined />}
                  onClick={() => setDialogOpen(true)}
                >
                  Agregar horario
                </Button>
                <Tooltip title="Disponible al conectar el módulo a datos aprobados">
                  <span>
                    <Button disabled startIcon={<FileDownloadOutlined />}>
                      Excel
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip title="Disponible al conectar el módulo a datos aprobados">
                  <span>
                    <Button disabled startIcon={<FileDownloadOutlined />}>
                      PDF
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip title="Esta vista previa no guarda información">
                  <span>
                    <Button disabled variant="contained" startIcon={<PublishOutlined />}>
                      Publicar
                    </Button>
                  </span>
                </Tooltip>
              </Stack>
            </Stack>

            <Stack
              direction={{ xs: 'column', lg: 'row' }}
              spacing={1}
              useFlexGap
              sx={{ mb: 2, flexWrap: 'wrap', alignItems: { lg: 'center' } }}
            >
              <TextField
                size="small"
                label="Buscar trabajador"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                sx={{ minWidth: 220 }}
              />
              <FormControl size="small" sx={{ minWidth: 190 }}>
                <InputLabel id="cargo-label">Cargo</InputLabel>
                <Select
                  labelId="cargo-label"
                  label="Cargo"
                  value={filtroCargo}
                  onChange={(event) => setFiltroCargo(event.target.value)}
                >
                  <MenuItem value="">Todos los cargos</MenuItem>
                  {cargos.map((cargo) => (
                    <MenuItem key={cargo} value={cargo}>
                      {cargo}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel id="filtro-regimen-label">Régimen</InputLabel>
                <Select
                  labelId="filtro-regimen-label"
                  label="Régimen"
                  value={filtroRegimen}
                  onChange={(event) => setFiltroRegimen(event.target.value)}
                >
                  <MenuItem value="">Todos</MenuItem>
                  <MenuItem value="CAS">CAS</MenuItem>
                  <MenuItem value="LOCADOR">Locador</MenuItem>
                </Select>
              </FormControl>
              <Chip
                label={`${personal.length} personas en el rol`}
                color="primary"
                variant="outlined"
              />
              <Chip label={`${totalTurnos} turnos asignados`} variant="outlined" />
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ alignSelf: 'center', maxWidth: 260 }}
              >
                Haga clic en una celda para alternar: M → T → N → Vacaciones → vacío.
              </Typography>
            </Stack>

            <Box sx={{ overflowX: 'auto', borderTop: '1px solid #e5eaf2' }}>
              <Box
                component="table"
                aria-label="Horario mensual del personal"
                sx={{
                  borderCollapse: 'separate',
                  borderSpacing: 0,
                  minWidth: 1520,
                  width: '100%',
                  '& th, & td': { borderBottom: '1px solid #edf0f5' },
                }}
              >
                <thead>
                  <tr>
                    <Box
                      component="th"
                      rowSpan={2}
                      sx={{
                        p: 1.5,
                        width: 250,
                        minWidth: 250,
                        textAlign: 'left',
                        bgcolor: '#f8faff',
                        color: '#63708b',
                        position: 'sticky',
                        left: 0,
                        zIndex: 3,
                        fontSize: 11,
                      }}
                    >
                      PERSONAL / RÉGIMEN
                    </Box>
                    <Box
                      component="th"
                      rowSpan={2}
                      sx={{
                        p: 1,
                        width: 90,
                        minWidth: 90,
                        bgcolor: '#f8faff',
                        position: 'sticky',
                        left: 250,
                        zIndex: 3,
                      }}
                    ></Box>
                    <Box
                      component="th"
                      colSpan={30}
                      sx={{
                        p: 1,
                        bgcolor: '#f8faff',
                        color: '#4057d8',
                        fontWeight: 800,
                        textAlign: 'center',
                      }}
                    >
                      {mes.toUpperCase()} 2026
                    </Box>
                  </tr>
                  <tr>
                    {dias.map((dia, index) => (
                      <Box
                        component="th"
                        key={dia}
                        sx={{
                          p: 0.5,
                          minWidth: 35,
                          textAlign: 'center',
                          bgcolor: '#f8faff',
                          color: diasSemana[index % 7] === 'D' ? '#e2635c' : '#4b5870',
                        }}
                      >
                        <Box sx={{ fontSize: 14, fontWeight: 800 }}>{dia}</Box>
                        <Box sx={{ fontSize: 10 }}>{etiquetasSemana[index % 7]}</Box>
                      </Box>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {personalFiltrado.map((persona, fila) => (
                    <tr key={persona.id}>
                      <Box
                        component="td"
                        sx={{
                          p: 1,
                          width: 250,
                          minWidth: 250,
                          fontWeight: 700,
                          bgcolor: 'white',
                          position: 'sticky',
                          left: 0,
                          zIndex: 2,
                        }}
                      >
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Box
                            sx={{
                              width: 34,
                              height: 34,
                              borderRadius: 1.5,
                              bgcolor: ['#dfe7ff', '#e9ddff', '#d7f5ec', '#ffe7d2'][fila % 4],
                              display: 'grid',
                              placeItems: 'center',
                              color: '#3753bd',
                              fontSize: 12,
                            }}
                          >
                            {persona.nombre
                              .split(' ')
                              .slice(0, 2)
                              .map((parte) => parte[0])
                              .join('')}
                          </Box>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 800 }}>
                              {persona.nombre}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {persona.cargo} · {persona.regimen}
                            </Typography>
                          </Box>
                        </Stack>
                      </Box>
                      <Box
                        component="td"
                        sx={{
                          p: 1,
                          width: 90,
                          minWidth: 90,
                          textAlign: 'center',
                          fontSize: 12,
                          bgcolor: 'white',
                          position: 'sticky',
                          left: 250,
                          zIndex: 2,
                        }}
                      ></Box>
                      {persona.turnos.map((turno, index) => (
                        <Box
                          component="td"
                          key={index}
                          onClick={() => cambiarTurno(persona.id, index + 1)}
                          sx={{
                            p: 0.6,
                            textAlign: 'center',
                            cursor: 'pointer',
                            bgcolor: index % 7 === 0 ? '#fafbfe' : 'white',
                            height: 57,
                          }}
                        >
                          <Box
                            sx={{
                              mx: 'auto',
                              px: 0.35,
                              py: 0.75,
                              minHeight: 30,
                              borderRadius: 1.2,
                              bgcolor: colorTurno[turno],
                              fontWeight: 800,
                              fontSize: turno.length > 2 ? 10 : 12,
                              color: turno === 'VAC' ? '#b54755' : '#35425d',
                              '&:hover': { outline: '2px solid #6e7ff0' },
                            }}
                          >
                            {turno}
                          </Box>
                        </Box>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </Box>
            </Box>
            <Stack direction="row" sx={{ mt: 2, gap: 2, flexWrap: 'wrap', fontSize: 13 }}>
              <Typography variant="body2">
                <b>M</b> Mañana · 07:00–13:00
              </Typography>
              <Typography variant="body2">
                <b>T</b> Tarde · 13:00–19:00
              </Typography>
              <Typography variant="body2">
                <b>N</b> Noche · 19:00–07:00
              </Typography>
              <Typography variant="body2">
                <b>HN</b> Horario normal · 08:00–17:00
              </Typography>
              <Typography variant="body2">
                <b>VAC</b> Vacaciones
              </Typography>
              <Typography variant="body2">
                <b>DESC</b> Descanso
              </Typography>
            </Stack>
          </Paper>
        </Box>
      </Box>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Agregar horario · vista previa</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField select autoFocus label="Trabajador" defaultValue="">
              <MenuItem value="">Seleccione un trabajador</MenuItem>
              {personal.map((persona) => (
                <MenuItem key={persona.id} value={String(persona.id)}>
                  {persona.nombre} · {persona.cargo}
                </MenuItem>
              ))}
            </TextField>
            <Stack direction="row" spacing={1}>
              <TextField fullWidth label="Fecha inicial" defaultValue="2026-11-01" />
              <TextField fullWidth label="Fecha final" defaultValue="2026-11-01" />
            </Stack>
            <FormControl fullWidth>
              <InputLabel id="regimen-label">Régimen</InputLabel>
              <Select labelId="regimen-label" label="Tipo de turno" defaultValue="M">
                {['M', 'T', 'N', 'HN', 'VAC', 'DESC', 'M/T'].map((turno) => (
                  <MenuItem key={turno} value={turno}>
                    {turno}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            startIcon={<SaveOutlined />}
            onClick={() => setDialogOpen(false)}
          >
            Guardar horario
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
