import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Chart, registerables, type ChartConfiguration } from 'chart.js';
import { Alert, Avatar, Box, Button, Chip, CircularProgress, MenuItem, Paper, Select, Stack, TextField, Typography } from '@mui/material';
import { ArrowForward, AssessmentOutlined, Inventory2Outlined, SupportAgentOutlined, DescriptionOutlined, PeopleAltOutlined, TrendingUp, Schedule } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { formatPersonFullName } from '../../../shared/text/person-name';
import { reportesApi, type Dashboard, type Indicador } from '../api/reportes-api';
import { horariosApi } from '../../horarios/api/horarios-api';
import { IncidenceStatusChip } from '../../soporte/components/incidence-status-chip';

Chart.register(...registerables);

const labels: Record<string, string> = { OPERATIVO: 'Operativos', INOPERATIVO: 'Inoperativos', ATENDIDO: 'Atendidos', EN_PROCESO: 'En proceso', PENDIENTE: 'Pendientes', CONFIRMADA: 'Confirmadas', EN_ELABORACION: 'En elaboración', BORRADOR: 'Borradores', ACTIVOS: 'Activos', INCIDENCIAS: 'Incidencias', REGISTRADA: 'Registradas', EN_ATENCION: 'En atención', EN_ESPERA: 'En espera', RESUELTA: 'Resueltas', CERRADA: 'Cerradas', ANULADA: 'Anuladas' };
const pretty = (value: string) => labels[value] ?? value.replaceAll('_', ' ').toLowerCase();

function datesFor(filter: string): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);
  const start = new Date(now);
  if (filter === '7') start.setDate(start.getDate() - 6);
  else if (filter === '30') start.setDate(start.getDate() - 29);
  else if (filter === 'year') start.setMonth(0, 1);
  else if (filter === 'today') return { from: to, to };
  else start.setFullYear(start.getFullYear() - 1);
  return { from: start.toISOString().slice(0, 10), to };
}

function ChartCanvas({ config, height = 170 }: { config: ChartConfiguration; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return undefined;
    const chart = new Chart(ref.current, config);
    return () => chart.destroy();
  }, [config]);
  return <Box sx={{ position: 'relative', height, width: '100%' }}><canvas ref={ref} /></Box>;
}

function total(items: Indicador[] = []) { return items.reduce((sum, item) => sum + item.cantidad, 0); }

function fechaActualLima(): string {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
}

function initialsFor(name: string): string {
  return name.split(/\s+/u).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('es-PE');
}

function nombreTurno(codigo: string): string {
  return ({ HN: 'Horario normal', M: 'Mañana', T: 'Tarde', MT: 'Mañana y tarde', N: 'Noche' })[codigo] ?? codigo;
}

function priorityTone(prioridad: string | null): { color: string; background: string; label: string } {
  const styles = {
    CRITICA: { color: '#b91c1c', background: '#fee2e2', label: 'CRÍTICA' },
    ALTA: { color: '#9a3412', background: '#ffedd5', label: 'ALTA' },
    MEDIA: { color: '#9a6700', background: '#fff4cc', label: 'MEDIA' },
    BAJA: { color: '#166534', background: '#dcfce7', label: 'BAJA' },
  } as const;
  return styles[prioridad as keyof typeof styles] ?? { color: '#475569', background: '#e2e8f0', label: prioridad ?? 'SIN PRIORIDAD' };
}

function Kpi({ title, value, icon, tone, helper }: { title: string; value: number; icon: React.ReactNode; tone: string; helper: string }) {
  return <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 1.25 }, minHeight: { xs: 108, md: 104 }, borderRadius: 2.5, borderColor: 'rgba(7,89,133,.14)', boxShadow: '0 8px 22px rgba(7,52,82,.05)' }}>
    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <Box sx={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: `${tone}16`, color: tone }}>{icon}</Box>
      <TrendingUp sx={{ color: '#2E8B57', fontSize: 20 }} />
    </Stack>
    <Typography color="text.secondary" sx={{ mt: 1, fontSize: '.78rem' }}>{title}</Typography>
    <Typography variant="h5" sx={{ mt: .1, fontWeight: 800, color: '#04184B' }}>{value.toLocaleString('es-PE')}</Typography>
    <Typography variant="caption" color="text.secondary">{helper}</Typography>
  </Paper>;
}

function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return <Paper variant="outlined" sx={{ p: { xs: 2, md: 1.5 }, borderRadius: 2.5, borderColor: 'rgba(7,89,133,.14)', boxShadow: '0 8px 22px rgba(7,52,82,.045)', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
    <Typography variant="subtitle1" sx={{ fontWeight: 750, color: '#04184B', lineHeight: 1.25 }}>{title}</Typography>
    {subtitle && <Typography variant="caption" color="text.secondary" sx={{ mt: .2 }}>{subtitle}</Typography>}
    <Box sx={{ mt: 1, minHeight: 0, flex: 1 }}>{children}</Box>
  </Paper>;
}

export default function DashboardPage(): React.JSX.Element {
  const navigate = useNavigate();
  const session = useCurrentSession();
  const personName = formatPersonFullName(session.data?.persona?.nombres, session.data?.persona?.apellidos);
  const todayLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'full', timeZone: 'America/Lima' }).format(new Date());
  const [filter, setFilter] = useState('30');
  const [customFrom, setCustomFrom] = useState(() => datesFor('30').from);
  const [customTo, setCustomTo] = useState(() => datesFor('30').to);
  const range = useMemo(() => filter === 'custom' ? { from: customFrom, to: customTo } : datesFor(filter), [customFrom, customTo, filter]);
  const query = useQuery({ queryKey: ['reportes', 'dashboard', range], queryFn: ({ signal }) => reportesApi.dashboard(range, signal), staleTime: 60_000 });
  const hoy = fechaActualLima();
  const turnosHoy = useQuery({ queryKey: ['horarios', 'dashboard', hoy], queryFn: () => horariosApi.consultar(hoy.slice(0, 7)), staleTime: 60_000 });
  const personalDeTurno = (turnosHoy.data?.personas ?? []).map((persona) => ({ ...persona, turnosDelDia: persona.turnos.filter((turno) => turno.fecha === hoy && turno.codigoTurno !== 'VAC') })).filter((persona) => persona.turnosDelDia.length > 0);
  const data = query.data;
  const incidenciasAbiertas = total(data?.incidenciasEstado.filter((x) => !['RESUELTA', 'CERRADA', 'ANULADA'].includes(x.etiqueta)) ?? []);
  const monthlyConfig = useMemo<ChartConfiguration | null>(() => data ? ({ type: 'bar', data: { labels: data.mensual.map((x) => x.etiqueta), datasets: [{ label: 'Registros', data: data.mensual.map((x) => x.cantidad), backgroundColor: '#075985', borderRadius: 7, maxBarThickness: 38 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => ` ${ctx.parsed.y} registros` } } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } } } }) : null, [data]);
  const lineConfig = useMemo<ChartConfiguration | null>(() => data ? ({ type: 'line', data: { labels: data.mensual.map((x) => x.etiqueta), datasets: [{ label: 'Actividad', data: data.mensual.map((x) => x.cantidad), borderColor: '#E08A00', backgroundColor: 'rgba(224,138,0,.12)', fill: true, tension: .35, pointRadius: 3 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } } } }) : null, [data]);
  return <Stack spacing={{ xs: 2, md: 1.25 }} sx={{ p: { xs: 2, md: 1.5 }, boxSizing: 'border-box', minHeight: { md: '100%' }, height: { md: '100%' }, overflow: { md: 'hidden' } }}>
    <Box sx={{ position: 'relative', minHeight: { xs: 150, md: 116 }, height: { md: 116 }, flexShrink: 0, overflow: 'hidden', borderRadius: 2.5, px: { xs: 2.5, md: 3 }, py: { xs: 2.5, md: 1.75 }, display: 'flex', alignItems: 'center', color: 'common.white', background: 'linear-gradient(118deg, #063B5B 0%, #075985 46%, #032A4B 100%)', boxShadow: '0 12px 28px rgba(7,52,82,.14)' }}>
      <Box sx={{ position: 'relative', zIndex: 2, maxWidth: { xs: '100%', md: '68%' } }}><Box sx={{ width: 30, height: 3, borderRadius: 4, bgcolor: '#E51B3E', mb: .75 }} /><Typography sx={{ fontSize: { xs: '1.7rem', md: '1.7rem' }, fontWeight: 800, lineHeight: 1.05 }}>Hola, {personName.split(' ')[0] || 'equipo'}</Typography><Typography variant="body2" sx={{ mt: .6, color: 'rgba(255,255,255,.84)' }}>Tu espacio de trabajo de Informática.</Typography><Typography variant="caption" sx={{ mt: .35, display: 'block', color: 'rgba(255,255,255,.68)', textTransform: 'capitalize' }}>{todayLabel}</Typography></Box>
      <Box component="img" src="/branding/mascota-soporte-ti-hero.png" alt="" aria-hidden="true" sx={{ display: { xs: 'none', md: 'block' }, position: 'absolute', right: 38, bottom: 0, height: 112, maxWidth: '30%', objectFit: 'contain', filter: 'drop-shadow(0 8px 10px rgba(1,28,48,.3))' }} />
      <Box sx={{ position: { xs: 'static', md: 'absolute' }, right: { md: 180 }, top: { md: '50%' }, transform: { md: 'translateY(-50%)' }, zIndex: 3, mt: { xs: 1.25, md: 0 } }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, alignItems: { sm: 'center' } }}><Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}><Schedule sx={{ color: 'rgba(255,255,255,.84)', fontSize: 20 }} /><Select size="small" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Periodo del dashboard" sx={{ minWidth: 160, bgcolor: 'background.paper' }}><MenuItem value="today">Hoy</MenuItem><MenuItem value="7">Últimos 7 días</MenuItem><MenuItem value="30">Últimos 30 días</MenuItem><MenuItem value="year">Este año</MenuItem><MenuItem value="all">Todo el historial</MenuItem><MenuItem value="custom">Rango personalizado</MenuItem></Select></Stack>{filter === 'custom' && <Stack direction="row" sx={{ gap: 1 }}><TextField size="small" type="date" label="Desde" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} /><TextField size="small" type="date" label="Hasta" value={customTo} onChange={(e) => setCustomTo(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} /></Stack>}</Stack>
      </Box>
    </Box>
    {query.isError && <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void query.refetch()}>Reintentar</Button>}>No se pudo cargar el resumen operativo.</Alert>}
    {query.isLoading && <Stack sx={{ alignItems: 'center', py: 8 }}><CircularProgress /><Typography color="text.secondary" sx={{ mt: 2 }}>Cargando indicadores…</Typography></Stack>}
    {data && <>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,1fr)', md: 'repeat(4,minmax(0,1fr))' }, gap: { xs: 1.5, md: 1 } }}>
        <Kpi title="Registros del periodo" value={total(data.mensual)} icon={<AssessmentOutlined />} tone="#075985" helper="Solicitudes, incidencias y fichas" />
        <Kpi title="Usuarios activos" value={total(data.usuariosActivos)} icon={<PeopleAltOutlined />} tone="#2E8B57" helper="Cuentas activas" />
        <Kpi title="Incidencias de hoy" value={data.incidenciasHoy} icon={<SupportAgentOutlined />} tone="#E08A00" helper="Registradas hoy en Perú" />
        <Kpi title="Incidencias atendidas" value={data.incidenciasAtendidas} icon={<TrendingUp />} tone="#2E8B57" helper="Resueltas o cerradas del periodo" />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' }, gap: { xs: 1.5, md: 1 }, height: { md: 210 }, minHeight: 0 }}>
        <Panel title="Registros por mes" subtitle="Volumen combinado del periodo seleccionado">{monthlyConfig && <ChartCanvas config={monthlyConfig} height={150} />}</Panel>
        <Panel title="Evolución de actividad" subtitle="Tendencia de registros">{lineConfig && <ChartCanvas config={lineConfig} height={150} />}</Panel>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, .81fr) minmax(0, 1.2fr) minmax(0, 1fr)' }, gap: { xs: 1.5, md: 1 }, alignItems: 'stretch', height: { md: 218 }, minHeight: 0 }}>
        <Panel title="Incidencias prioritarias" subtitle={`${incidenciasAbiertas} abiertas · críticas primero`}>
          {data.incidenciasPrioritarias.length === 0 ? <Typography color="text.secondary" variant="body2">No hay incidencias abiertas en este periodo.</Typography> : <Stack spacing={.75} sx={{ height: 150, overflowY: 'auto', pr: .5 }}>{data.incidenciasPrioritarias.map((incidencia) => {
            const tone = priorityTone(incidencia.prioridad);
            return <Button key={incidencia.incidenciaId} onClick={() => navigate(`/soporte/incidencias/${incidencia.incidenciaId}`)} sx={{ p: .75, minHeight: 0, textAlign: 'left', textTransform: 'none', alignItems: 'stretch', justifyContent: 'stretch', border: '1px solid rgba(7,89,133,.12)', borderRadius: 1.5, color: 'text.primary' }}><Box sx={{ minWidth: 0, width: '100%' }}><Stack direction="row" sx={{ justifyContent: 'space-between', gap: .5, alignItems: 'center' }}><Typography variant="caption" sx={{ fontWeight: 800 }} noWrap>{incidencia.codigo}</Typography><Chip size="small" label={tone.label} sx={{ height: 20, color: tone.color, bgcolor: tone.background, border: `1px solid ${tone.color}55`, fontWeight: 800 }} /></Stack><Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mt: .25 }}>{incidencia.problema}</Typography><Box sx={{ mt: .5 }}><IncidenceStatusChip estado={incidencia.estado} /></Box></Box></Button>;
          })}</Stack>}
        </Panel>
        <Panel title="Actividad reciente" subtitle="Últimas operaciones registradas"><Stack sx={{ height: 145, overflowY: 'auto', pr: 0.5 }} divider={<Box sx={{ borderBottom: '1px solid rgba(7,89,133,.08)' }} />} spacing={0}>{data.actividad.length === 0 ? <Typography color="text.secondary">No hay actividad para este periodo.</Typography> : data.actividad.map((item) => <Stack key={`${item.fechaEvento}-${item.accion}-${item.claveObjeto ?? ''}`} direction="row" sx={{ alignItems: 'center', gap: 1, py: .75 }}><Box sx={{ width: 30, height: 30, borderRadius: '50%', bgcolor: '#E6F2FC', color: '#075985', display: 'grid', placeItems: 'center' }}><DescriptionOutlined sx={{ fontSize: 17 }} /></Box><Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="caption" sx={{ display: 'block', fontWeight: 700 }} noWrap>{pretty(item.accion)}</Typography><Typography variant="caption" color="text.secondary" noWrap>{item.nombreUsuario ?? 'Sistema'} · {item.tipoObjeto}{item.claveObjeto ? ` · ${item.claveObjeto}` : ''}</Typography></Box><Chip size="small" label={pretty(item.resultado)} color={item.resultado === 'EXITO' ? 'success' : 'default'} /></Stack>)}</Stack></Panel>
        <Panel title="Personal de turno de hoy" subtitle="Informática · horario actual">
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
            <Typography variant="caption" color="text.secondary">{hoy.split('-').reverse().join('/')}</Typography>
            <Chip label={personalDeTurno.length} color="primary" size="small" />
          </Stack>
          {turnosHoy.isLoading ? <Typography color="text.secondary">Consultando horario…</Typography> : turnosHoy.isError ? <Typography color="error">No se pudo consultar el horario.</Typography> : personalDeTurno.length === 0 ? <Typography color="text.secondary">No hay personal de Informática con turno registrado para hoy.</Typography> : <Stack spacing={.75} sx={{ height: 112, overflowY: 'auto', pr: 0.5 }}>{personalDeTurno.map((persona) => <Stack key={persona.horarioMensualPersonaId} direction="row" sx={{ alignItems: 'center', gap: 1, minWidth: 0 }}><Avatar sx={{ width: 30, height: 30, bgcolor: '#E6F2FC', color: '#075985', fontSize: 11 }}>{initialsFor(persona.nombre)}</Avatar><Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="caption" sx={{ display: 'block', fontWeight: 700 }} noWrap>{persona.nombre}</Typography><Typography variant="caption" color="text.secondary" noWrap>{persona.regimen}</Typography></Box><Box sx={{ textAlign: 'right', flexShrink: 0 }}>{persona.turnosDelDia.map((turno) => <Typography key={`${turno.fecha}-${turno.codigoTurno}-${turno.horaInicio ?? ''}`} variant="caption" sx={{ display: 'block', fontWeight: 700, color: '#075985', whiteSpace: 'nowrap' }}>{turno.horaInicio && turno.horaFin ? `${nombreTurno(turno.codigoTurno)} · ${turno.horaInicio}–${turno.horaFin}` : `${nombreTurno(turno.codigoTurno)} · Programado`}</Typography>)}</Box></Stack>)}</Stack>}
          <Button size="small" onClick={() => navigate('/horario')} sx={{ mt: .5, px: 0, minHeight: 24, textTransform: 'none', fontWeight: 700 }}>Ver horario</Button>
        </Panel>
      </Box>
      <Box sx={{ display: { xs: 'block', md: 'none' } }}><Typography variant="h6" sx={{ color: '#04184B', fontWeight: 750, mb: 1.25 }}>Accesos rápidos</Typography><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,1fr)' }, gap: 1.5 }}>{[{ label: 'Incidencias', path: '/soporte/incidencias', icon: <SupportAgentOutlined /> }, { label: 'Bienes tecnológicos', path: '/inventario/bienes', icon: <Inventory2Outlined /> }, { label: 'Fichas de pedido', path: '/documentos-y-firma/fichas-pedido', icon: <DescriptionOutlined /> }, { label: 'Reportes', path: '/reportes/dashboard', icon: <AssessmentOutlined /> }].map((item) => <Button key={item.label} onClick={() => navigate(item.path)} variant="outlined" startIcon={item.icon} endIcon={<ArrowForward />} sx={{ justifyContent: 'flex-start', py: 1.4, borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>{item.label}</Button>)}</Box></Box>
    </>}
  </Stack>;
}
