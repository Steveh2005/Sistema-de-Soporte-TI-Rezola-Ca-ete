import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { ApiError } from '../../../shared/api/http-client';
import { inventarioApi } from '../../inventario/api/inventario-api';
import { Componente, componentesApi } from '../api/componentes-api';

export default function ComponentesPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [querySearch, setQuerySearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [tipoId, setTipoId] = useState('');
  const [marcaId, setMarcaId] = useState('');
  const [modeloManual, setModeloManual] = useState('');
  const [color, setColor] = useState('');
  const [denominacion, setDenominacion] = useState('');
  const [modalidad, setModalidad] = useState<'INDIVIDUAL' | 'POR_CANTIDAD'>('POR_CANTIDAD');
  const [selected, setSelected] = useState<Componente | null>(null);
  const [expandedComponentId, setExpandedComponentId] = useState<number | null>(null);
  const [codigo, setCodigo] = useState('');
  const [serie, setSerie] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const componentes = useQuery({
    queryKey: ['stock', 'componentes', querySearch],
    queryFn: ({ signal }) => componentesApi.listar(1, 25, querySearch || undefined, signal),
  });
  const tipos = useQuery({
    queryKey: ['inventario', 'catalogos', 'tipos-elemento'],
    queryFn: ({ signal }) => inventarioApi.tiposElemento(signal),
  });
  const marcas = useQuery({
    queryKey: ['inventario', 'catalogos', 'marcas'],
    queryFn: ({ signal }) => inventarioApi.marcas(signal),
  });
  const unidades = useQuery({
    queryKey: ['stock', 'unidades', expandedComponentId],
    queryFn: ({ signal }) => componentesApi.unidades(expandedComponentId!, signal),
    enabled: expandedComponentId !== null,
  });
  const crear = useMutation({
    mutationFn: componentesApi.crear,
    onSuccess: async () => {
      setCreateOpen(false);
      setTipoId('');
      setMarcaId('');
      setModeloManual('');
      setColor('');
      setDenominacion('');
      await queryClient.invalidateQueries({ queryKey: ['stock', 'componentes'] });
      setNotice('Componente registrado correctamente.');
    },
  });
  const crearUnidad = useMutation({
    mutationFn: componentesApi.crearUnidad,
    onSuccess: async (_, input) => {
      setSelected(null);
      setCodigo('');
      setSerie('');
      setExpandedComponentId(input.componenteId);
      await queryClient.invalidateQueries({ queryKey: ['stock', 'unidades', input.componenteId] });
      setNotice('Unidad individual guardada correctamente.');
    },
  });
  const errorMessage = (error: unknown, fallback: string) =>
    error instanceof ApiError ? error.message : fallback;
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setQuerySearch(search.trim());
  };
  return (
    <Stack spacing={2.5}>
      <div>
        <Typography color="text.secondary" variant="caption">
          Inventario / Componentes y accesorios
        </Typography>
        <Typography variant="h4">Componentes y accesorios</Typography>
        <Typography color="text.secondary">
          Catálogo técnico y unidades individuales registradas.
        </Typography>
      </div>
      {notice && (
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      <Paper component="form" onSubmit={submitSearch} sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField
            fullWidth
            label="Buscar"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            slotProps={{ input: { startAdornment: <SearchIcon sx={{ mr: 1 }} /> } }}
          />
          <Button type="submit" variant="contained">
            Buscar
          </Button>
          <Button startIcon={<AddIcon />} variant="outlined" onClick={() => setCreateOpen(true)}>
            Registrar
          </Button>
        </Stack>
      </Paper>
      {componentes.isError ? (
        <Alert severity="error">
          {errorMessage(componentes.error, 'No se pudieron cargar los componentes.')}
        </Alert>
      ) : (
        <Paper sx={{ p: 2 }}>
          <Typography variant="subtitle1">
            {componentes.data?.pagination.totalItems ?? 0} componentes registrados
          </Typography>
          {componentes.data?.items.map((componente) => (
            <Stack
              key={componente.componenteId}
              sx={{ py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}
              spacing={0.75}
            >
              <Typography sx={{ fontWeight: 700 }}>{componente.denominacion}</Typography>
              <Typography color="text.secondary" variant="body2">
                {componente.tipoNombre} · {componente.modalidad} · {componente.estado}
              </Typography>
              {componente.modalidad === 'INDIVIDUAL' && (
                <Stack direction="row" spacing={1}>
                  <Button size="small" onClick={() => setSelected(componente)}>
                    Agregar unidad con código patrimonial
                  </Button>
                  <Button
                    size="small"
                    onClick={() =>
                      setExpandedComponentId(
                        expandedComponentId === componente.componenteId
                          ? null
                          : componente.componenteId,
                      )
                    }
                  >
                    {expandedComponentId === componente.componenteId
                      ? 'Ocultar unidades'
                      : 'Ver unidades'}
                  </Button>
                </Stack>
              )}
              {expandedComponentId === componente.componenteId && (
                <Stack sx={{ pl: 1, pt: 0.5 }} spacing={0.5}>
                  {unidades.isPending && (
                    <Typography color="text.secondary" variant="body2">
                      Cargando unidades...
                    </Typography>
                  )}
                  {unidades.isError && (
                    <Alert severity="error">
                      {errorMessage(unidades.error, 'No se pudieron cargar las unidades.')}
                    </Alert>
                  )}
                  {!unidades.isPending &&
                    !unidades.isError &&
                    (unidades.data?.length ?? 0) === 0 && (
                      <Typography color="text.secondary" variant="body2">
                        Aún no hay unidades registradas.
                      </Typography>
                    )}
                  {unidades.data?.map((unidad) => (
                    <Typography key={unidad.unidadComponenteId} variant="body2">
                      Código patrimonial: {unidad.codigo ?? '—'} · Serie: {unidad.serie ?? '—'} ·
                      Estado: {unidad.estado}
                    </Typography>
                  ))}
                </Stack>
              )}
            </Stack>
          ))}
        </Paper>
      )}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Registrar componente o accesorio</DialogTitle>
        <DialogContent>
          <Stack sx={{ mt: 1 }} spacing={2}>
            {crear.isError && (
              <Alert severity="error">
                {errorMessage(crear.error, 'No se pudo registrar el componente.')}
              </Alert>
            )}
            <TextField
              select
              label="Tipo tecnológico"
              value={tipoId}
              onChange={(event) => {
                setTipoId(event.target.value);
                setModeloManual('');
              }}
              required
            >
              <MenuItem value="" disabled>
                Seleccione un tipo
              </MenuItem>
              {(tipos.data ?? []).map((tipo) => (
                <MenuItem key={tipo.tipoId} value={tipo.tipoId}>
                  {tipo.nombre}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Marca"
              value={marcaId}
              onChange={(event) => {
                setMarcaId(event.target.value);
                setModeloManual('');
              }}
            >
              <MenuItem value="">Sin marca</MenuItem>
              {(marcas.data ?? []).map((marca) => (
                <MenuItem key={marca.marcaId} value={marca.marcaId}>
                  {marca.nombre}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Modelo"
              value={modeloManual}
              onChange={(event) => setModeloManual(event.target.value)}
              disabled={!marcaId}
              helperText={
                !marcaId
                  ? 'Seleccione una marca para registrar el modelo.'
                  : 'Escriba el modelo manualmente.'
              }
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            <TextField
              label="Color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              label="Denominación"
              value={denominacion}
              onChange={(event) => setDenominacion(event.target.value)}
              required
            />
            <TextField
              select
              label="Modalidad"
              value={modalidad}
              onChange={(event) => setModalidad(event.target.value as typeof modalidad)}
            >
              <MenuItem value="POR_CANTIDAD">Por cantidad</MenuItem>
              <MenuItem value="INDIVIDUAL">Individual</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancelar</Button>
          <Button
            disabled={crear.isPending || !tipoId || !denominacion.trim()}
            variant="contained"
            onClick={() =>
              crear.mutate({
                tipoId: Number(tipoId),
                ...(marcaId ? { marcaId: Number(marcaId) } : {}),
                ...(modeloManual.trim() ? { modeloManual: modeloManual.trim() } : {}),
                ...(color.trim() ? { color: color.trim() } : {}),
                denominacion,
                modalidad,
              })
            }
          >
            Guardar
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={selected !== null} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle>Agregar unidad individual</DialogTitle>
        <DialogContent>
          <Stack sx={{ mt: 1 }} spacing={2}>
            {crearUnidad.isError && (
              <Alert severity="error">
                {errorMessage(crearUnidad.error, 'No se pudo guardar la unidad.')}
              </Alert>
            )}
            <Typography color="text.secondary">{selected?.denominacion}</Typography>
            <TextField
              label="Código patrimonial"
              value={codigo}
              onChange={(event) => setCodigo(event.target.value)}
              required
            />
            <TextField
              label="Número de serie"
              value={serie}
              onChange={(event) => setSerie(event.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Cancelar</Button>
          <Button
            disabled={crearUnidad.isPending || !codigo.trim()}
            variant="contained"
            onClick={() =>
              selected &&
              crearUnidad.mutate({
                componenteId: selected.componenteId,
                codigo: codigo.trim(),
                ...(serie.trim() ? { serie: serie.trim() } : {}),
              })
            }
          >
            Guardar unidad
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
