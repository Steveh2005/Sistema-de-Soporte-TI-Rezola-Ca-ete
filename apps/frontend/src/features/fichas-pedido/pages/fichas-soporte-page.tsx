import { OpenInNew } from '@mui/icons-material';
import { Alert, Button, Dialog, DialogContent, DialogTitle, Paper, Stack, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fichasPedidoApi } from '../api/fichas-pedido-api';
import { fichasSoporteApi } from '../api/fichas-soporte-api';
import { FichaSoporteDetail } from '../components/ficha-soporte-detail';

export default function FichasSoportePage(): React.JSX.Element {
  const [fichaPedidoId, setFichaPedidoId] = useState('');
  const [filtros, setFiltros] = useState({
    q: '',
    fechaDesde: '',
    fechaHasta: '',
    dependencia: '',
    registroDocumento: '',
    registroExpediente: '',
  });
  const [aplicados, setAplicados] = useState(filtros);
  const [soporteSeleccionado, setSoporteSeleccionado] = useState<number | null>(null);
  const id = Number(fichaPedidoId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['fichas-soporte', id],
    queryFn: ({ signal }) => fichasSoporteApi.listar(id, signal),
    enabled: id > 0,
  });
  const resultados = useQuery({
    queryKey: ['fichas-soporte-busqueda', aplicados],
    queryFn: ({ signal }) => fichasPedidoApi.listar(1, 25, aplicados, signal),
  });
  const consultarSoporte = async (fichaId: number) => {
    setFichaPedidoId(String(fichaId));
    const items = await queryClient.fetchQuery({
      queryKey: ['fichas-soporte', fichaId],
      queryFn: ({ signal }) => fichasSoporteApi.listar(fichaId, signal),
    });
    if (items[0]) setSoporteSeleccionado(items[0].fichaSoporteTecnicoId);
  };
  useEffect(() => {
    if (id > 0 && !query.isFetching) {
      document.getElementById('resultado-consulta-soporte')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [id, query.isFetching]);
  return (
    <Stack spacing={2.5}>
      <div>
        <Typography color="text.secondary" variant="caption">
          Documentos y Firma
        </Typography>
        <Typography variant="h4">Fichas de Soporte</Typography>
        <Typography color="text.secondary">
          Consulta las fichas vinculadas a una Ficha de Pedido.
        </Typography>
      </div>
      <Paper
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          setAplicados(filtros);
        }}
        sx={{ p: 2 }}
      >
        <TextField
          fullWidth
          label="Documento, expediente o ID"
          value={filtros.q}
          onChange={(event) => setFiltros({ ...filtros, q: event.target.value })}
        />
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ mt: 1 }}>
          <TextField
            type="date"
            label="Fecha desde"
            value={filtros.fechaDesde}
            onChange={(e) => setFiltros({ ...filtros, fechaDesde: e.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="date"
            label="Fecha hasta"
            value={filtros.fechaHasta}
            onChange={(e) => setFiltros({ ...filtros, fechaHasta: e.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Dependencia"
            value={filtros.dependencia}
            onChange={(e) => setFiltros({ ...filtros, dependencia: e.target.value })}
          />
          <TextField
            label="Reg. documento"
            value={filtros.registroDocumento}
            onChange={(e) => setFiltros({ ...filtros, registroDocumento: e.target.value })}
          />
          <TextField
            label="Reg. expediente"
            value={filtros.registroExpediente}
            onChange={(e) => setFiltros({ ...filtros, registroExpediente: e.target.value })}
          />
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
          <Button type="submit" variant="contained" sx={{ minWidth: 132, whiteSpace: 'nowrap' }}>
            Buscar fichas
          </Button>
          <TextField
            size="small"
            type="number"
            label="Consultar por ID"
            value={fichaPedidoId}
            onChange={(event) => setFichaPedidoId(event.target.value)}
          />
        </Stack>
      </Paper>
      {(resultados.data?.items ?? []).map((ficha) => (
        <Paper key={ficha.fichaPedidoId} sx={{ p: 2 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            sx={{ justifyContent: 'space-between', gap: 1 }}
          >
            <Typography>
              <b>FP #{ficha.fichaPedidoId}</b> · {ficha.numeroDocumento} · Exp.{' '}
              {ficha.numeroExpediente} · {ficha.unidadSolicitante.nombre} · {ficha.estado}
            </Typography>
            <Button onClick={() => void consultarSoporte(ficha.fichaPedidoId)}>
              Consultar soporte
            </Button>
          </Stack>
        </Paper>
      ))}
      <div id="resultado-consulta-soporte">
        {id > 0 && query.isFetching && <Alert severity="info">Consultando soporte...</Alert>}
        {id > 0 && query.isError && (
          <Alert severity="error">No se pudieron consultar las Fichas de Soporte.</Alert>
        )}
        {id > 0 && !query.isFetching && query.data?.length === 0 && (
          <Alert severity="info">No hay Fichas de Soporte para esta Ficha de Pedido.</Alert>
        )}
        {(query.data ?? []).map((item) => (
          <Paper key={item.fichaSoporteTecnicoId} sx={{ p: 2, mb: 2 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <Typography sx={{ fontWeight: 700 }}>
                  Ficha de Soporte #{item.fichaSoporteTecnicoId}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {item.identificacionManual ??
                    `Referencia ${item.bienTecnologicoId ?? item.componenteAccesorioId}`}{' '}
                  · {item.estado}
                </Typography>
              </div>
              <Button
                endIcon={<OpenInNew />}
                onClick={() =>
                  void navigate(`/documentos-y-firma/fichas-soporte/${item.fichaSoporteTecnicoId}`)
                }
              >
                Ver detalle
              </Button>
            </Stack>
          </Paper>
        ))}
      </div>
      <Dialog
        open={soporteSeleccionado !== null}
        onClose={() => setSoporteSeleccionado(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Ficha de Soporte Técnico</DialogTitle>
        <DialogContent>
          {soporteSeleccionado !== null && <FichaSoporteDetail id={soporteSeleccionado} />}
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
