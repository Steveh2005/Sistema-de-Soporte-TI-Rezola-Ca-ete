import { Add, Edit, Search } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { organizacionApi } from '../api/organizacion-api';
import { organizacionKeys } from '../api/organizacion-query-keys';
import { ErrorState, LoadingState } from '../components/page-state';
import { useOrganizationPermissions } from '../hooks/use-organization-permissions';
import type { Persona } from '../types/organizacion';
import { organizationError } from '../utils/errors';

type FormState = {
  nombres: string;
  apellidos: string;
  observaciones: string;
  estado: 'ACTIVO' | 'INACTIVO';
};
const emptyForm = (): FormState => ({
  nombres: '',
  apellidos: '',
  observaciones: '',
  estado: 'ACTIVO',
});

export default function PersonasPage(): React.JSX.Element {
  const permissions = useOrganizationPermissions();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Persona>();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const people = useQuery({
    queryKey: organizacionKeys.personas(page, 25, search),
    queryFn: ({ signal }) => organizacionApi.personas(page, 25, search, signal),
    enabled: permissions.consultar,
  });
  const detail = useQuery({
    queryKey: organizacionKeys.persona(selected?.personaId ?? 0),
    queryFn: ({ signal }) => organizacionApi.persona(selected!.personaId, signal),
    enabled: Boolean(selected),
  });
  useEffect(() => {
    let disposed = false;
    if (detail.data && open)
      queueMicrotask(() => {
        if (disposed) return;
        setForm({
          nombres: detail.data.nombres,
          apellidos: detail.data.apellidos,
          observaciones: detail.data.observaciones ?? '',
          estado: detail.data.estado,
        });
      });
    return () => {
      disposed = true;
    };
  }, [detail.data, open]);
  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, observaciones: form.observaciones.trim() || null };
      return selected
        ? organizacionApi.editarPersona(selected.personaId, {
            ...body,
            version: detail.data!.version!,
          })
        : organizacionApi.crearPersona(body);
    },
    onSuccess: async (person) => {
      setSelected(person);
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });
  if (!permissions.consultar)
    return <Alert severity="warning">No tienes permiso para consultar Personas.</Alert>;
  const startCreate = () => {
    setSelected(undefined);
    setForm(emptyForm());
    save.reset();
    setOpen(true);
  };
  const startEdit = (person: Persona) => {
    setSelected(person);
    save.reset();
    setOpen(true);
  };
  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Gestión de Personas</Typography>
        <Typography color="text.secondary">
          Registro y mantenimiento de las Personas que pueden asociarse a cuentas y asignaciones
          institucionales.
        </Typography>
      </Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          fullWidth
          label="Buscar por nombres o apellidos"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          slotProps={{ input: { startAdornment: <Search sx={{ mr: 1 }} /> } }}
        />
        {permissions.personas && (
          <Button startIcon={<Add />} variant="contained" onClick={startCreate}>
            Registrar persona
          </Button>
        )}
      </Stack>
      {people.isLoading && <LoadingState />}
      {people.isError && <ErrorState error={people.error} />}
      <Stack spacing={1}>
        {people.data?.items.map((person) => (
          <Box
            key={person.personaId}
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              p: 2,
              display: 'flex',
              gap: 2,
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontWeight: 700 }}>
                {person.apellidos}, {person.nombres}
              </Typography>
              <Chip
                size="small"
                color={person.estado === 'ACTIVO' ? 'success' : 'default'}
                label={person.estado}
                sx={{ mt: 0.5 }}
              />
            </Box>
            <Button onClick={() => startEdit(person)}>
              Detalle{permissions.personas ? ' / Editar' : ''}
            </Button>
          </Box>
        ))}
      </Stack>
      {people.data && people.data.pagination.totalPages > 1 && (
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <Typography sx={{ alignSelf: 'center' }}>
            Página {page} de {people.data.pagination.totalPages}
          </Typography>
          <Button
            disabled={page >= people.data.pagination.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Siguiente
          </Button>
        </Stack>
      )}
      <Dialog open={open} onClose={() => !save.isPending && setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{selected ? 'Detalle de Persona' : 'Registrar Persona'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {save.error && <Alert severity="error">{organizationError(save.error)}</Alert>}
            <TextField
              label="Nombres"
              required
              value={form.nombres}
              disabled={!permissions.personas}
              onChange={(event) => update('nombres', event.target.value)}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              label="Apellidos"
              required
              value={form.apellidos}
              disabled={!permissions.personas}
              onChange={(event) => update('apellidos', event.target.value)}
              slotProps={{ htmlInput: { maxLength: 150 } }}
            />
            <TextField
              label="Estado"
              select
              value={form.estado}
              disabled={!permissions.personas}
              onChange={(event) => update('estado', event.target.value as FormState['estado'])}
            >
              {['ACTIVO', 'INACTIVO'].map((value) => (
                <MenuItem key={value} value={value}>
                  {value}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Observaciones"
              multiline
              minRows={3}
              value={form.observaciones}
              disabled={!permissions.personas}
              onChange={(event) => update('observaciones', event.target.value)}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
              helperText="Para pruebas E2E, identifica explícitamente la persona como datos sintéticos de desarrollo."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cerrar</Button>
          {permissions.personas && (
            <Button
              startIcon={<Edit />}
              variant="contained"
              disabled={
                !form.nombres.trim() ||
                !form.apellidos.trim() ||
                save.isPending ||
                (Boolean(selected) && detail.isLoading)
              }
              onClick={() => save.mutate()}
            >
              {selected ? 'Guardar cambios' : 'Registrar'}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
