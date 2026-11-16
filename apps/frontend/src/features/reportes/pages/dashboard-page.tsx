import { Alert, Box, Paper, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { reportesApi, type Indicador } from '../api/reportes-api';
function Card({ titulo, items }: { titulo: string; items: Indicador[] }) {
  const total = items.reduce((sum, item) => sum + item.cantidad, 0);
  const max = Math.max(1, ...items.map((item) => item.cantidad));
  const colors = ['#0b6694', '#e08a00', '#2e8b57', '#7b61a8'];
  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6">{titulo}</Typography>
        <Typography variant="h4" sx={{ fontWeight: 800, color: 'primary.main' }}>{total}</Typography>
      </Stack>
      {items[0]?.etiqueta === 'NO_DISPONIBLE' ? (
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          Aún no disponible: falta aplicar la migración correspondiente.
        </Typography>
      ) : (
        <Stack spacing={1.25} sx={{ mt: 2 }}>
          {items.map((x, index) => (
            <Box key={x.etiqueta}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.35 }}>
                <Typography color="text.secondary" variant="body2">{x.etiqueta}</Typography>
                <Typography sx={{ fontWeight: 700 }} variant="body2">{x.cantidad}</Typography>
              </Stack>
              <Box sx={{ height: 9, borderRadius: 99, bgcolor: 'action.hover', overflow: 'hidden' }}>
                <Box sx={{ width: `${(x.cantidad / max) * 100}%`, height: '100%', bgcolor: colors[index % colors.length], borderRadius: 99 }} />
              </Box>
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}
function Donut({ items }: { items: Indicador[] }) {
  const total = items.reduce((sum, x) => sum + x.cantidad, 0);
  const colors = ['#0b6694', '#e08a00', '#2e8b57', '#7b61a8'];
  const stops = items.reduce<{ stops: string[]; cursor: number }>((acc, x, i) => {
    const start = acc.cursor;
    const cursor = start + (total ? (x.cantidad / total) * 100 : 0);
    acc.stops.push(`${colors[i % colors.length]} ${start}% ${cursor}%`);
    return { stops: acc.stops, cursor };
  }, { stops: [], cursor: 0 }).stops;
  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
      <Typography variant="h6">Distribución de Fichas</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ mt: 2, alignItems: 'center' }}>
        <Box sx={{ width: 150, height: 150, borderRadius: '50%', background: `conic-gradient(${stops.join(',')})`, display: 'grid', placeItems: 'center' }}>
          <Box sx={{ width: 82, height: 82, borderRadius: '50%', bgcolor: 'background.paper', display: 'grid', placeItems: 'center' }}>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>{total}</Typography>
          </Box>
        </Box>
        <Stack spacing={1}>
          {items.map((x, i) => <Stack key={x.etiqueta} direction="row" spacing={1} sx={{ alignItems: 'center' }}><Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: colors[i % colors.length] }} /><Typography variant="body2">{x.etiqueta}: <b>{x.cantidad}</b></Typography></Stack>)}
        </Stack>
      </Stack>
    </Paper>
  );
}
export default function DashboardPage(): React.JSX.Element {
  const q = useQuery({
    queryKey: ['reportes', 'dashboard'],
    queryFn: ({ signal }) => reportesApi.dashboard(signal),
  });
  if (q.isError) return <Alert severity="error">{q.error.message}</Alert>;
  const d = q.data;
  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography color="text.secondary" variant="caption">
          Reportes
        </Typography>
        <Typography variant="h4">Dashboard operativo</Typography>
        <Typography color="text.secondary">
          Indicadores derivados del estado actual del sistema.
        </Typography>
      </Box>
      {q.isLoading ? (
        <Typography>Cargando indicadores…</Typography>
      ) : (
        d && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0,1fr))' },
              gap: 2,
            }}
          >
            <Card titulo="Bienes tecnológicos" items={d.bienes} />
            <Card titulo="Incidencias" items={d.incidencias} />
            <Card titulo="Componentes activos" items={d.componentes} />
            <Card titulo="Fichas de Pedido" items={d.fichasPedido} />
            <Donut items={d.fichasPedido} />
            <Card titulo="Atenciones técnicas" items={d.atenciones} />
            <Card titulo="Fichas de Baja" items={d.fichasBaja} />
            <Card titulo="Stock operativo" items={d.stock} />
            <Card titulo="Licencias de software" items={d.licencias} />
          </Box>
        )
      )}
    </Stack>
  );
}
