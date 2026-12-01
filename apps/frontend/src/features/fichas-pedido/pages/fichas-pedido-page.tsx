import { Add, CheckCircleOutlined, DescriptionOutlined, Edit, ExpandLess, ExpandMore, PictureAsPdf, Search } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasPedidoApi, type FichaDetalle, type FichaResumen } from '../api/fichas-pedido-api';
import { AtencionFichaPedidoPanel } from '../components/atencion-ficha-pedido-panel';
import { FichaPedidoForm } from '../components/ficha-pedido-form';
import { FichasSoportePanel } from '../components/fichas-soporte-panel';
import { PdfPreviewDialog } from '../components/pdf-preview-dialog';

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
  const revisions = useQuery({
    queryKey: ['fichas-pedido', value.fichaPedidoId, 'revisiones'],
    queryFn: () => fichasPedidoApi.revisiones(value.fichaPedidoId),
  });
  const queryClient = useQueryClient();
  const [pedidoPdfUrl, setPedidoPdfUrl] = useState<string | null>(null);
  const [showFullReviewHistory, setShowFullReviewHistory] = useState(false);
  const revisionVigente = revisions.data?.find((item) => item.vigente);
  const reviewHistory = revisions.data ?? [];
  const reviewGroups = reviewHistory.reduce<Array<{ key: string; decision: string; cuenta: string; fecha: string; count: number }>>((groups, item) => {
    const previous = groups[groups.length - 1];
    const key = `${item.decision}-${item.cuentaRevisora}`;
    if (previous?.key === key) {
      previous.count += 1;
      previous.fecha = item.fechaDecision;
    } else {
      groups.push({ key, decision: item.decision, cuenta: item.cuentaRevisora, fecha: item.fechaDecision, count: 1 });
    }
    return groups;
  }, []);
  const visibleReviewItems = showFullReviewHistory
    ? reviewHistory.map((item) => ({ key: String(item.revisionId), decision: item.decision, cuenta: item.cuentaRevisora, fecha: item.fechaDecision, count: 1 }))
    : reviewGroups.slice(0, 3);
  const review = useMutation({
    mutationFn: (decision: 'APROBADA' | 'RECHAZADA') =>
      fichasPedidoApi.revisar(
        value.fichaPedidoId,
        decision,
        window.prompt('Observación (opcional):') ?? undefined,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['fichas-pedido', value.fichaPedidoId] });
      void queryClient.invalidateQueries({
        queryKey: ['fichas-pedido', value.fichaPedidoId, 'revisiones'],
      });
      void queryClient.invalidateQueries({ queryKey: ['fichas-pedido'] });
    },
  });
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
                startIcon={<PictureAsPdf />}
                onClick={() =>
                  setPedidoPdfUrl(`/api/v1/fichas-pedido/${value.fichaPedidoId}/archivo`)
                }
              >
                {value.contenidoPedido ? 'Ver PDF del pedido' : 'Ver documento'}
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
            <Button
              disabled={
                review.isPending ||
                value.estado === 'ATENDIDO' ||
                revisionVigente?.decision === 'APROBADA'
              }
              onClick={() => review.mutate('APROBADA')}
              variant="contained"
              color="success"
            >
              Aprobar revisión
            </Button>
            <Button
              disabled={
                review.isPending ||
                value.estado === 'ATENDIDO' ||
                revisionVigente?.decision === 'RECHAZADA'
              }
              onClick={() => review.mutate('RECHAZADA')}
              variant="outlined"
              color="error"
            >
              Rechazar revisión
            </Button>
          </Stack>
          <Box>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <CheckCircleOutlined fontSize="small" color="primary" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Historial de revisión</Typography>
                {reviewHistory.length > 0 && <Chip size="small" label={reviewHistory.length} />}
              </Stack>
              {reviewHistory.length > 3 && <Button size="small" endIcon={showFullReviewHistory ? <ExpandLess /> : <ExpandMore />} onClick={() => setShowFullReviewHistory((value) => !value)}>{showFullReviewHistory ? 'Mostrar menos' : 'Ver todo'}</Button>}
            </Stack>
            {reviewHistory.length === 0 ? (
              <Typography color="text.secondary">Sin decisiones registradas.</Typography>
            ) : (
              <Stack spacing={0.5} sx={{ maxHeight: showFullReviewHistory ? 190 : 76, overflowY: 'auto', pr: 0.5 }}>
                {visibleReviewItems.map((item) => {
                  return <Box key={item.key} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.5, borderRadius: 1, bgcolor: 'action.hover' }}><Chip size="small" color={item.decision === 'APROBADA' ? 'success' : 'error'} label={item.count > 1 ? `${item.decision} ×${item.count}` : item.decision} /><Typography variant="caption" color="text.secondary" noWrap>{item.cuenta} · {new Date(item.fecha).toLocaleString('es-PE')}</Typography></Box>;
                })}
              </Stack>
            )}
          </Box>
          {review.isError && (
            <Alert severity="error">
              {review.error instanceof Error
                ? review.error.message
                : 'No se pudo registrar la revisión.'}
            </Alert>
          )}
          <FichasSoportePanel
            fichaPedidoId={value.fichaPedidoId}
            estado={value.estado}
            requiere={value.requiereFichaSoporte}
            requiereBaja={value.requiereFichaBaja ?? null}
          />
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
      <PdfPreviewDialog
        open={pedidoPdfUrl !== null}
        title="Vista previa de Ficha de Pedido"
        url={pedidoPdfUrl}
        onClose={() => setPedidoPdfUrl(null)}
      />
    </Dialog>
  );
}

export default function FichasPedidoPage() {
  const [params, setParams] = useSearchParams(),
    session = useCurrentSession();
  const incidenciaId = Number(params.get('incidenciaId')) || undefined;
  const abrirNuevaDesdeIncidencia = params.get('nueva') === '1' && Boolean(incidenciaId);
  const [term, setTerm] = useState(params.get('q') ?? ''),
    [selected, setSelected] = useState<number>(),
    [newOpen, setNewOpen] = useState(abrirNuevaDesdeIncidencia),
    [editing, setEditing] = useState<FichaDetalle>();
  const canRead = session.data?.permisos.includes('soporte.fichas.pedido.consultar') ?? false,
    canCreate = session.data?.permisos.includes('soporte.fichas.pedido.crear') ?? false,
    canUpdate = session.data?.permisos.includes('soporte.fichas.pedido.actualizar') ?? false;
  const page = Math.max(1, Number(params.get('page') ?? 1));
  const list = useQuery({
    queryKey: ['fichas-pedido', page, params.toString()],
    queryFn: ({ signal }) =>
      fichasPedidoApi.listar(
        page,
        25,
        {
          ...(params.get('q') ? { q: params.get('q')! } : {}),
          ...(incidenciaId ? { incidenciaId } : {}),
        },
        signal,
      ),
    enabled: canRead,
  });
  const detail = useQuery({
    queryKey: ['fichas-pedido', selected],
    queryFn: ({ signal }) => fichasPedidoApi.detalle(selected!, signal),
    enabled: selected !== undefined,
  });
  const search = (p = 1) =>
    setParams({
      page: String(p),
      pageSize: '25',
      ...(term ? { q: term } : {}),
      ...(incidenciaId ? { incidenciaId: String(incidenciaId) } : {}),
    });
  const estadoVisual = (estado: FichaResumen['estado']) => {
    const estilos = {
      PENDIENTE: { label: 'PENDIENTE', color: '#9a6700', background: '#fff4cc' },
      EN_PROCESO: { label: 'EN PROCESO', color: '#075985', background: '#dff2ff' },
      ATENDIDO: { label: 'ATENDIDO', color: '#166534', background: '#dcfce7' },
    } as const;
    return estilos[estado];
  };
  if (!canRead)
    return <Alert severity="error">No tienes permiso para consultar Fichas de Pedido.</Alert>;
  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
        <Box>
          <Typography color="text.secondary" variant="caption" sx={{ fontWeight: 700 }}>Documentos y firma&nbsp;&nbsp;/&nbsp;&nbsp;Fichas de pedido</Typography>
          <Typography variant="h4">Fichas de Pedido</Typography>
          <Typography color="text.secondary">
            {incidenciaId
              ? `Fichas vinculadas a la incidencia #${incidenciaId}.`
              : 'Registro y atención documental.'}
          </Typography>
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
        <Alert severity="info">
          {incidenciaId
            ? 'Aún no hay una Ficha de Pedido vinculada a esta incidencia.'
            : 'No hay fichas registradas.'}
        </Alert>
      ) : (
        list.data.items.map((x) => (
          <Card key={x.fichaPedidoId} variant="outlined" sx={{ borderRadius: 2.5, borderLeft: '4px solid', borderLeftColor: estadoVisual(x.estado).color, boxShadow: '0 6px 20px rgba(13,54,82,.04)' }}>
            <CardActionArea onClick={() => setSelected(x.fichaPedidoId)}>
              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <Box sx={{ display: 'grid', placeItems: 'center', width: 42, height: 42, borderRadius: 2, bgcolor: 'rgba(7,89,133,.10)', color: 'primary.main', flex: '0 0 auto' }}><DescriptionOutlined /></Box>
                    <Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 800 }}>{x.numeroDocumento}</Typography><Typography variant="body2" color="text.secondary">Expediente {x.numeroExpediente}</Typography><Typography variant="caption" color="text.secondary">{x.unidadSolicitante.nombre}</Typography></Box>
                  </Stack>
                  <Chip size="small" label={estadoVisual(x.estado).label} sx={{ color: estadoVisual(x.estado).color, bgcolor: estadoVisual(x.estado).background, fontWeight: 800, border: `1px solid ${estadoVisual(x.estado).color}55`, flex: '0 0 auto' }} />
                </Stack>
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
      <FichaPedidoForm
        open={newOpen}
        incidenciaId={incidenciaId}
        onClose={() => {
          setNewOpen(false);
          if (params.get('nueva') === '1') {
            const next = new URLSearchParams(params);
            next.delete('nueva');
            setParams(next);
          }
        }}
      />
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
