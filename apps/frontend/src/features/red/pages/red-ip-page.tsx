import { Add, Search } from '@mui/icons-material';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { httpGet, httpPost } from '../../../shared/api/http-client';
import { useCurrentSession } from '../../auth/hooks/use-current-session';

type RegistroRed = {
  ip: string;
  mac: string | null;
  dependencia: string | null;
  ambiente: string | null;
  usuario: string | null;
};

const columns: Array<{ key: keyof RegistroRed; label: string }> = [
  { key: 'ip', label: 'IP' },
  { key: 'mac', label: 'MAC' },
  { key: 'dependencia', label: 'Dependencia' },
  { key: 'ambiente', label: 'Ambiente' },
  { key: 'usuario', label: 'Usuario' },
];

export default function RedIpPage(): React.JSX.Element {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    ip: '',
    mac: '',
    dependenciaId: '',
    ambienteId: '',
    usuarioId: '',
  });
  const session = useCurrentSession();
  const client = useQueryClient();
  const permitted = session.data?.permisos.includes('red.interfaces.consultar') ?? false;
  const inventory = useQuery({
    queryKey: ['red', 'inventario-simple'],
    queryFn: ({ signal }) => httpGet<RegistroRed[]>('/api/v1/red/inventario-simple', signal),
    enabled: permitted,
    retry: false,
  });
  const catalogs = useQuery({
    queryKey: ['red', 'inventario-simple', 'catalogos'],
    queryFn: () =>
      httpGet<{
        dependencias: Array<{ id: number; nombre: string }>;
        ambientes: Array<{ id: number; nombre: string }>;
        usuarios: Array<{ id: number; nombre: string }>;
      }>('/api/v1/red/inventario-simple/catalogos'),
    enabled: open,
    retry: false,
  });
  const save = useMutation({
    mutationFn: () =>
      httpPost('/api/v1/red/inventario-simple', {
        ip: form.ip,
        mac: form.mac,
        dependenciaId: Number(form.dependenciaId),
        ambienteId: Number(form.ambienteId),
        usuarioId: Number(form.usuarioId),
      }),
    onSuccess: () => {
      setOpen(false);
      setForm({ ip: '', mac: '', dependenciaId: '', ambienteId: '', usuarioId: '' });
      void client.invalidateQueries({ queryKey: ['red', 'inventario-simple'] });
    },
  });
  const rows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return inventory.data ?? [];
    return (inventory.data ?? []).filter((row) =>
      columns.some((column) =>
        String(row[column.key] ?? '')
          .toLocaleLowerCase()
          .includes(term),
      ),
    );
  }, [inventory.data, search]);

  if (!permitted) return <Alert severity="warning">No tienes permiso para consultar Red/IP.</Alert>;
  return (
    <Stack spacing={2}>
      <Stack spacing={0.5}>
        <Typography variant="h4">Inventario de Red/IP</Typography>
        <Typography color="text.secondary">
          Consulta simplificada de las asignaciones de red vigentes.
        </Typography>
      </Stack>
      <Stack direction="row" spacing={2}>
        <TextField
          fullWidth
          size="small"
          label="Buscar IP, MAC, dependencia, ambiente o usuario"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          slotProps={{ input: { startAdornment: <Search sx={{ mr: 1 }} /> } }}
        />
        <Button variant="contained" startIcon={<Add />} onClick={() => setOpen(true)}>
          Agregar
        </Button>
      </Stack>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Agregar registro de red</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {save.isError && <Alert severity="error">No se pudo guardar el registro.</Alert>}
            <TextField
              required
              label="IP"
              value={form.ip}
              onChange={(e) => setForm({ ...form, ip: e.target.value })}
            />
            <TextField
              required
              label="MAC"
              placeholder="AA:BB:CC:DD:EE:FF"
              value={form.mac}
              onChange={(e) => setForm({ ...form, mac: e.target.value })}
            />
            {(
              [
                ['dependenciaId', 'Dependencia', catalogs.data?.dependencias],
                ['ambienteId', 'Ambiente', catalogs.data?.ambientes],
                ['usuarioId', 'Usuario', catalogs.data?.usuarios],
              ] as const
            ).map(([key, label, options]) => (
              <TextField
                key={key}
                required
                select
                label={label}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              >
                {(options ?? []).map((option) => (
                  <MenuItem key={option.id} value={option.id}>
                    {option.nombre}
                  </MenuItem>
                ))}
              </TextField>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={
              save.isPending || catalogs.isLoading || Object.values(form).some((value) => !value)
            }
            onClick={() => save.mutate()}
          >
            Guardar
          </Button>
        </DialogActions>
      </Dialog>
      {inventory.isError && (
        <Alert severity="error">No fue posible consultar el inventario de red.</Alert>
      )}
      <Paper>
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.key}>{column.label}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.ip}>
                {columns.map((column) => (
                  <TableCell key={column.key}>{row[column.key] ?? '—'}</TableCell>
                ))}
              </TableRow>
            ))}
            {!inventory.isLoading && !inventory.isError && !rows.length && (
              <TableRow>
                <TableCell colSpan={columns.length}>No hay registros.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
    </Stack>
  );
}
