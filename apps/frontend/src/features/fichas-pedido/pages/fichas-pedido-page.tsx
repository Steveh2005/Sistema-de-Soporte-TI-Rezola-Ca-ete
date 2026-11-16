import { Add, Edit, OpenInNew, Search } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasPedidoApi, type FichaDetalle } from '../api/fichas-pedido-api';
import { AtencionFichaPedidoPanel } from '../components/atencion-ficha-pedido-panel';
import { FichaPedidoForm } from '../components/ficha-pedido-form';
import { FichasBajaPanel } from '../components/fichas-baja-panel';
import { FichasSoportePanel } from '../components/fichas-soporte-panel';

function Detail({
  value,
  canUpdate,
  onClose,
  onEdit,
}: {
  value: FichaDetalle;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const session = useCurrentSession();
  const puedeConsultarIncidencia =
    session.data?.permisos.includes('soporte.incidencias.consultar') ?? false;
  const revisions = useQuery({ queryKey: ['fichas-pedido', value.fichaPedidoId, 'revisiones'], queryFn: () => fichasPedidoApi.revisiones(value.fichaPedidoId) });
  const review = useMutation({ mutationFn: (decision: 'APROBADA' | 'RECHAZADA') => fichasPedidoApi.revisar(value.fichaPedidoId, decision, window.prompt('Observación (opcional):') ?? undefined) });
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Ficha de Pedido</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h6">
              {value.numeroDocumento} · {value.numeroExpediente}
            </Typography>
            <Typography>
              {value.unidadSolicitante.nombre} · {value.estado}
            </Typography>
            {value.archivo && (
              <Button
                startIcon={<OpenInNew />}
                onClick={() =>
                  window.open(`/api/v1/fichas-pedido/${value.fichaPedidoId}/archivo`, '_blank')
                }
              >
                {value.contenidoPedido ? 'Abrir PDF del pedido' : 'Ver documento'}
              </Button>
            )}
            {value.incidenciaId && puedeConsultarIncidencia && (
              <Button component={Link} to={`/soporte/incidencias/${value.incidenciaId}`}>
                Ver incidencia vinculada
              </Button>
            )}
          </Box>
          <AtencionFichaPedidoPanel
            fichaPedidoId={value.fichaPedidoId}
            estado={value.estado}
            requiereDocumentos={Boolean(value.requiereFichaSoporte || value.requiereFichaBaja)}
          />
          <Stack direction="row" spacing={1}>
            <Button disabled={review.isPending} onClick={() => review.mutate('APROBADA')} variant="contained" color="success">Aprobar revisión</Button>
            <Button disabled={review.isPending} onClick={() => review.mutate('RECHAZADA')} variant="outlined" color="error">Rechazar revisión</Button>
          </Stack>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Historial de revisión</Typography>
            {(revisions.data ?? []).length === 0 ? <Typography color="text.secondary">Sin decisiones registradas.</Typography> : (revisions.data ?? []).map((r) => (
              <Typography key={r.revisionId} variant="body2">{r.decision} · {r.cuentaRevisora} · {new Date(r.fechaDecision).toLocaleString('es-PE')}{r.observaciones ? ` · ${r.observaciones}` : ''}</Typography>
            ))}
          </Box>
          {review.isError && <Alert severity="error">{review.error instanceof Error ? review.error.message : 'No se pudo registrar la revisión.'}</Alert>}
          <FichasSoportePanel
            fichaPedidoId={value.fichaPedidoId}
            estado={value.estado}
            requiere={value.requiereFichaSoporte}
          />
          <FichasBajaPanel fichaPedidoId={value.fichaPedidoId} estado={value.estado} />
        </Stack>
      </DialogContent>
      <DialogActions>
        {canUpdate && (
          <Button startIcon={<Edit />} onClick={onEdit}>
            Editar ficha
          </Button>
        )}
        <Button onClick={onClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function FichasPedidoPage() {
  const [params, setParams] = useSearchParams(),
    session = useCurrentSession();
  const incidenciaId = Number(params.get('incidenciaId')) || undefined;
  const [term, setTerm] = useState(params.get('q') ?? ''),
    [selected, setSelected] = useState<number>(),
    [newOpen, setNewOpen] = useState(false),
    [editing, setEditing] = useState<FichaDetalle>();
  const canRead = session.data?.permisos.includes('soporte.fichas.pedido.consultar') ?? false,
    canCreate = session.data?.permisos.includes('soporte.fichas.pedido.crear') ?? false,
    canUpdate = session.data?.permisos.includes('soporte.fichas.pedido.actualizar') ?? false;
  const page = Math.max(1, Number(params.get('page') ?? 1));
  const list = useQuery({
    queryKey: ['fichas-pedido', page, params.toString()],
    queryFn: ({ signal }) =>
      fichasPedidoApi.listar(page, 25, params.get('q') ? { q: params.get('q')! } : {}, signal),
    enabled: canRead,
  });
  const detail = useQuery({
    queryKey: ['fichas-pedido', selected],
    queryFn: ({ signal }) => fichasPedidoApi.detalle(selected!, signal),
    enabled: selected !== undefined,
  });
  const search = (p = 1) =>
    setParams({ page: String(p), pageSize: '25', ...(term ? { q: term } : {}) });
  if (!canRead)
    return <Alert severity="error">No tienes permiso para consultar Fichas de Pedido.</Alert>;
  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h4">Fichas de Pedido</Typography>
          <Typography color="text.secondary">Registro y atención documental.</Typography>
        </Box>
        {canCreate && (
          <Button startIcon={<Add />} variant="contained" onClick={() => setNewOpen(true)}>
            Nueva ficha
          </Button>
        )}
      </Stack>
      <Stack
        component="form"
        direction="row"
        spacing={1}
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <TextField
          fullWidth
          label="Documento o expediente"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <Button type="submit" startIcon={<Search />}>
          Buscar
        </Button>
      </Stack>
      {!list.data?.items.length ? (
        <Alert severity="info">No hay fichas registradas.</Alert>
      ) : (
        list.data.items.map((x) => (
          <Card key={x.fichaPedidoId}>
            <CardActionArea onClick={() => setSelected(x.fichaPedidoId)}>
              <CardContent>
                <Typography sx={{ fontWeight: 700 }}>{x.numeroDocumento}</Typography>
                <Typography>
                  Expediente {x.numeroExpediente} · {x.unidadSolicitante.nombre} · {x.estado}
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))
      )}
      <Pagination
        page={page}
        count={Math.max(1, list.data?.pagination.totalPages ?? 1)}
        onChange={(_, p) => search(p)}
      />
      <FichaPedidoForm open={newOpen} incidenciaId={incidenciaId} onClose={() => setNewOpen(false)} />
      <FichaPedidoForm
        open={editing !== undefined}
        detail={editing}
        onClose={() => setEditing(undefined)}
      />
      {detail.data && (
        <Detail
          value={detail.data}
          canUpdate={canUpdate}
          onClose={() => setSelected(undefined)}
          onEdit={() => {
            setEditing(detail.data);
            setSelected(undefined);
          }}
        />
      )}
    </Stack>
  );
}
