/* eslint-disable @typescript-eslint/no-explicit-any -- Tipos OpenAPI de diálogos de política se consolidan con el módulo de prioridad. */
import { Add, CheckCircleOutlined, Edit, Visibility } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
import { useState } from 'react';
import { ApiError } from '../../../shared/api/http-client';
import { soporteApi } from '../api/soporte-api';
import { soporteKeys } from '../api/soporte-query-keys';
import { ErrorState, LoadingState } from '../components/page-state';
import { useSupportPermissions } from '../hooks/use-support-permissions';
import { supportErrorMessage } from '../utils/errors';
const crit = ['NORMAL', 'ALTA', 'CRITICA'];
const impact = ['BAJO', 'MEDIO', 'ALTO'];
const severity = ['BAJA', 'MEDIA', 'ALTA'];
const priority = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'];
export default function PriorityPoliciesPage(): React.JSX.Element {
  const p = useSupportPermissions(),
    c = useQueryClient(),
    [selected, setSelected] = useState<number | null>(null),
    [create, setCreate] = useState(false),
    [edit, setEdit] = useState(false),
    [rule, setRule] = useState<number | null>(null);
  const list = useQuery({
    queryKey: soporteKeys.politicas,
    queryFn: ({ signal }) => soporteApi.politicas(signal),
    enabled: !!p.politicasConsultar,
  });
  const detail = useQuery({
    queryKey: soporteKeys.politica(selected ?? 0),
    queryFn: ({ signal }) => soporteApi.politica(selected!, signal),
    enabled: selected !== null,
  });
  const refresh = () =>
    Promise.all([
      c.invalidateQueries({ queryKey: soporteKeys.politicas }),
      c.invalidateQueries({ queryKey: soporteKeys.politica(selected ?? 0) }),
    ]);
  const activate = useMutation({
    mutationFn: () => soporteApi.activarPolitica(selected!, detail.data!.version),
    onSuccess: refresh,
  });
  if (!p.politicasConsultar)
    return <ErrorState error={new ApiError(403, 'Sin permiso para consultar políticas.')} />;
  if (list.isLoading) return <LoadingState />;
  if (list.isError) return <ErrorState error={list.error} />;
  const draft = detail.data?.estado === 'BORRADOR';
  const err = activate.error;
  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800 }}>
            Políticas de prioridad
          </Typography>
          <Typography color="text.secondary">Matriz de 27 combinaciones obligatorias.</Typography>
        </Box>
        {p.politicasAdministrar ? (
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreate(true)}>
            Nuevo borrador
          </Button>
        ) : null}
      </Stack>
      {err ? <Alert severity="error">{supportErrorMessage(err)}</Alert> : null}
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        {(list.data ?? []).map((x) => (
          <Card key={x.politicaId} variant="outlined" sx={{ flex: 1 }}>
            <CardContent>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography sx={{ fontWeight: 700 }}>{x.codigoVersion}</Typography>
                <Chip label={x.estado} color={x.estado === 'ACTIVA' ? 'success' : 'default'} />
              </Stack>
              <Typography>{x.nombre}</Typography>
              <Button startIcon={<Visibility />} onClick={() => setSelected(x.politicaId)}>
                Ver y editar
              </Button>
            </CardContent>
          </Card>
        ))}
      </Stack>
      {detail.isLoading ? <LoadingState /> : null}
      {detail.data ? (
        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  {detail.data.nombre}
                </Typography>
                <Typography>{detail.data.reglas.length}/27 reglas configuradas</Typography>
              </Box>
              {draft && p.politicasAdministrar ? (
                <Stack direction="row" spacing={1}>
                  <Button startIcon={<Edit />} onClick={() => setEdit(true)}>
                    Editar borrador
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<CheckCircleOutlined />}
                    disabled={detail.data.reglas.length !== 27 || activate.isPending}
                    onClick={() => activate.mutate()}
                  >
                    Activar
                  </Button>
                </Stack>
              ) : null}
            </Stack>
            {detail.data.reglas.length !== 27 ? (
              <Alert severity="warning" sx={{ mt: 1 }}>
                El borrador está incompleto y no se puede activar.
              </Alert>
            ) : null}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3,1fr)' },
                gap: 1,
                mt: 2,
              }}
            >
              {detail.data.reglas.map((r) => (
                <Button
                  key={r.reglaId}
                  disabled={!draft || !p.politicasAdministrar}
                  variant="outlined"
                  onClick={() => setRule(r.reglaId)}
                >
                  {r.criticidad} · {r.impacto} · {r.severidad}: {r.prioridadResultante}
                </Button>
              ))}
            </Box>
            {draft && p.politicasAdministrar ? (
              <Button startIcon={<Add />} sx={{ mt: 2 }} onClick={() => setRule(0)}>
                Agregar regla
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      <PolicyDialog
        open={create || edit}
        initial={edit ? detail.data : undefined}
        onClose={() => {
          setCreate(false);
          setEdit(false);
        }}
        onDone={(id) => {
          setSelected(id);
          void refresh();
        }}
      />
      <RuleDialog
        open={rule !== null}
        policy={detail.data}
        ruleId={rule}
        onClose={() => setRule(null)}
        onDone={() => void refresh()}
      />
    </Stack>
  );
}
function PolicyDialog({
  open,
  initial,
  onClose,
  onDone,
}: {
  open: boolean;
  initial: any;
  onClose: () => void;
  onDone: (id: number) => void;
}) {
  const [v, setV] = useState<any>(
    initial ?? { codigoVersion: '', nombre: '', descripcion: '', observaciones: '' },
  );
  const m = useMutation({
    mutationFn: () =>
      initial
        ? soporteApi.actualizarPolitica(initial.politicaId, { ...v, version: initial.version })
        : soporteApi.crearPolitica(v),
    onSuccess: (r: any) => {
      onDone(r.politicaId);
      onClose();
    },
  });
  return (
    <Dialog open={open} onClose={onClose} fullWidth>
      <DialogTitle>{initial ? 'Editar borrador' : 'Nuevo borrador'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {(['codigoVersion', 'nombre', 'descripcion', 'observaciones'] as const).map((k) => (
            <TextField
              key={k}
              label={k}
              required={k === 'codigoVersion' || k === 'nombre'}
              value={v[k] ?? ''}
              onChange={(e) => setV({ ...v, [k]: e.target.value })}
            />
          ))}
        </Stack>
        {m.error ? <Alert severity="error">{supportErrorMessage(m.error)}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button
          disabled={m.isPending || !v.codigoVersion?.trim() || !v.nombre?.trim()}
          onClick={() => m.mutate()}
          variant="contained"
        >
          Guardar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
function RuleDialog({
  open,
  policy,
  ruleId,
  onClose,
  onDone,
}: {
  open: boolean;
  policy: any;
  ruleId: number | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const existing = policy?.reglas.find((x: any) => x.reglaId === ruleId);
  const [v, setV] = useState<any>(
    existing ?? {
      criticidad: 'NORMAL',
      impacto: 'BAJO',
      severidad: 'BAJA',
      prioridadResultante: 'MEDIA',
    },
  );
  const m = useMutation({
    mutationFn: () =>
      existing
        ? soporteApi.actualizarRegla(policy.politicaId, existing.reglaId, {
            ...v,
            version: existing.version,
          })
        : soporteApi.crearRegla(policy.politicaId, v),
    onSuccess: () => {
      onDone();
      onClose();
    },
  });
  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>{existing ? 'Editar regla' : 'Agregar regla'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {[
            ['criticidad', 'Criticidad', crit],
            ['impacto', 'Impacto', impact],
            ['severidad', 'Severidad', severity],
            ['prioridadResultante', 'Prioridad', priority],
          ].map(([k, l, opts]: any) => (
            <TextField
              key={k}
              select
              label={l}
              value={v[k]}
              onChange={(e) => setV({ ...v, [k]: e.target.value })}
            >
              {opts.map((x: string) => (
                <MenuItem key={x} value={x}>
                  {x}
                </MenuItem>
              ))}
            </TextField>
          ))}
        </Stack>
        {m.error ? <Alert severity="error">{supportErrorMessage(m.error)}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" disabled={m.isPending} onClick={() => m.mutate()}>
          Guardar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
