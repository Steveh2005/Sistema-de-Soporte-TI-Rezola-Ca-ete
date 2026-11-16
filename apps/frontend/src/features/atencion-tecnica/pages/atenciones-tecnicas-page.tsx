import { Add } from '@mui/icons-material';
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
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { atencionTecnicaApi } from '../api/atencion-tecnica-api';

export default function AtencionesTecnicasPage(): React.JSX.Element {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [bienId, setBienId] = useState('');
  const [incidenciaId, setIncidenciaId] = useState('');
  const [subtipo, setSubtipo] = useState<'MANTENIMIENTO' | 'EVALUACION'>('MANTENIMIENTO');
  const query = useQuery({
    queryKey: ['atenciones-tecnicas'],
    queryFn: ({ signal }) => atencionTecnicaApi.listar(signal),
  });
  const create = useMutation({
    mutationFn: atencionTecnicaApi.crear,
    onSuccess: async () => {
      setOpen(false);
      setBienId('');
      setIncidenciaId('');
      await client.invalidateQueries({ queryKey: ['atenciones-tecnicas'] });
    },
  });
  const submit = () =>
    create.mutate(
      incidenciaId
        ? { bienId: Number(bienId), incidenciaId: Number(incidenciaId), subtipo }
        : { bienId: Number(bienId), subtipo },
    );
  return (
    <Stack spacing={2.5}>
      <div>
        <Typography color="text.secondary" variant="caption">
          Soporte Técnico / Atención técnica
        </Typography>
        <Typography variant="h4">Atenciones técnicas</Typography>
        <Typography color="text.secondary">
          Registra mantenimientos y evaluaciones técnicas de bienes.
        </Typography>
      </div>
      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        <Button startIcon={<Add />} variant="contained" onClick={() => setOpen(true)}>
          Nueva atención
        </Button>
      </Stack>
      {query.isError ? (
        <Alert severity="error">{query.error.message}</Alert>
      ) : (
        <Paper sx={{ p: 2 }}>
          {query.data?.length === 0 ? (
            <Typography color="text.secondary">No hay atenciones registradas.</Typography>
          ) : (
            query.data?.map((item) => (
              <Stack
                key={item.atencionTecnicaId}
                direction="row"
                sx={{
                  justifyContent: 'space-between',
                  py: 1.5,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <div>
                  <Typography sx={{ fontWeight: 700 }}>
                    Atención #{item.atencionTecnicaId} · Bien #{item.bienId}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {item.subtipo ?? 'Detalle pendiente'}
                    {item.incidenciaId ? ` · Incidencia #${item.incidenciaId}` : ''}
                  </Typography>
                </div>
                <Typography variant="body2">{item.estado}</Typography>
                {item.incidenciaId ? (
                  <Button
                    size="small"
                    onClick={() =>
                      void navigate(
                        `/documentos-y-firma/fichas-pedido?incidenciaId=${item.incidenciaId}`,
                      )
                    }
                  >
                    Generar ficha de pedido
                  </Button>
                ) : null}
              </Stack>
            ))
          )}
        </Paper>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nueva atención técnica</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {create.isError && <Alert severity="error">{create.error.message}</Alert>}
            <TextField
              required
              type="number"
              label="ID del Bien"
              value={bienId}
              onChange={(event) => setBienId(event.target.value)}
            />
            <TextField
              type="number"
              label="ID de Incidencia"
              helperText="Obligatorio para evaluación y mantenimiento correctivo."
              value={incidenciaId}
              onChange={(event) => setIncidenciaId(event.target.value)}
            />
            <TextField
              select
              label="Tipo"
              value={subtipo}
              onChange={(event) => setSubtipo(event.target.value as typeof subtipo)}
            >
              <MenuItem value="MANTENIMIENTO">Mantenimiento</MenuItem>
              <MenuItem value="EVALUACION">Evaluación técnica</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={!bienId || create.isPending || (subtipo === 'EVALUACION' && !incidenciaId)}
            onClick={submit}
          >
            Crear
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
