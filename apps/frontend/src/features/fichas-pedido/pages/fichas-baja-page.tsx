import { Alert, Box, Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { fichasBajaApi } from '../api/fichas-baja-api';
import { fichasPedidoApi } from '../api/fichas-pedido-api';
import { inventarioApi } from '../../inventario/api/inventario-api';
import { PdfPreviewDialog } from '../components/pdf-preview-dialog';

function extraerCodigosPatrimoniales(equipos: string | undefined): string[] {
  if (!equipos) return [];
  const encontrados = new Set<string>();
  const patron = /(?:c[oó]digo\s+patrimonial\s*:?\s*)([A-Za-z0-9-]+)/giu;
  for (const coincidencia of equipos.matchAll(patron)) {
    if (coincidencia[1]) encontrados.add(coincidencia[1]);
  }
  return [...encontrados];
}

export default function FichasBajaPage() {
  const [fp, setFp] = useState(''),
    [busquedaPedido, setBusquedaPedido] = useState(''),
    [obj, setObj] = useState(''),
    [codigoPatrimonial, setCodigoPatrimonial] = useState(''),
    [bienTecnologicoId, setBienTecnologicoId] = useState(''),
    [justificacion, setJustificacion] = useState(''),
    [recomendacion, setRecomendacion] = useState(''),
    [causal, setCausal] = useState(''),
    qc = useQueryClient(),
    id = Number(fp),
    [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const pedidos = useQuery({
    queryKey: ['fichas-pedido-selector-baja', busquedaPedido.trim()],
    queryFn: ({ signal }) =>
      fichasPedidoApi.listar(1, 25, { q: busquedaPedido.trim() }, signal),
    enabled: busquedaPedido.trim().length >= 2 && id === 0,
  });
  const fichasRegistradas = useQuery({
    queryKey: ['fichas-baja-todas'],
    queryFn: () => fichasBajaApi.listarTodas(),
  });
  const list = useQuery({
    queryKey: ['fichas-baja', id],
    queryFn: () => fichasBajaApi.listar(id),
    enabled: id > 0,
  });
  const fichaPedido = useQuery({
    queryKey: ['ficha-pedido-para-baja', id],
    queryFn: ({ signal }) => fichasPedidoApi.detalle(id, signal),
    enabled: id > 0,
  });
  const codigosDelPedido = extraerCodigosPatrimoniales(fichaPedido.data?.contenidoPedido?.equipos);
  const codigoDesdePedido = codigosDelPedido.length === 1 ? (codigosDelPedido[0] ?? '') : '';
  const codigoVisible = codigoPatrimonial || codigoDesdePedido;
  const bienes = useQuery({
    queryKey: ['bienes-selector-ficha-baja', codigoVisible],
    queryFn: () => inventarioApi.bienes(1, 25, codigoVisible || undefined),
    enabled: id > 0 && codigoVisible.trim().length > 0,
  });
  const bienAutomatico =
    bienes.data?.items.length === 1 ? String(bienes.data.items[0]?.bienId ?? '') : '';
  const bienSeleccionadoId = bienTecnologicoId || bienAutomatico;
  const crear = useMutation({
    mutationFn: () =>
      fichasBajaApi.crear(id, {
        fechaEvaluacion: new Date().toISOString().slice(0, 10),
        ...(bienSeleccionadoId ? { bienTecnologicoId: Number(bienSeleccionadoId) } : {}),
        identificacionManual: obj,
        justificacionBaja: justificacion,
        recomendacion: recomendacion as 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR',
        causales: [{ codigo: causal as never }],
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['fichas-baja', id] }),
  });
  const pdf = useMutation({
    mutationFn: async (fichaBajaId: number) => {
      const versiones = await fichasBajaApi.versiones(fichaBajaId);
      const firmada = versiones.find((version) => Boolean(version.tieneFirma));
      const version = firmada ?? versiones[0];
      if (version) return { versionId: version.versionId, existente: true };
      const creada = await fichasBajaApi.pdf(fichaBajaId);
      return { ...creada, existente: false };
    },
  });
  const generarPdf = (fichaBajaId: number) => {
    pdf.mutate(fichaBajaId, {
      onSuccess: (result) => {
        const versionUrl = `/api/v1/fichas-baja/${fichaBajaId}/versiones/${result.versionId}/archivo`;
        setPdfPreviewUrl(versionUrl);
      },
    });
  };
  return (
    <Stack spacing={2}>
      <Typography variant="h4">Fichas de Baja</Typography>
      <Alert severity="warning">BORRADOR DE PRUEBA — no produce baja patrimonial ni firmas.</Alert>
      <Box>
        <Typography variant="h6" sx={{ mb: 0.5 }}>Fichas de Baja registradas</Typography>
        <Typography color="text.secondary" variant="body2">Consulta las fichas ya elaboradas y el avance de sus firmas.</Typography>
      </Box>
      {fichasRegistradas.isLoading && <Typography color="text.secondary">Cargando Fichas de Baja…</Typography>}
      {fichasRegistradas.isError && <Alert severity="error">No fue posible cargar las Fichas de Baja registradas.</Alert>}
      {fichasRegistradas.data?.length === 0 && <Alert severity="info">Aún no hay Fichas de Baja registradas.</Alert>}
      {(fichasRegistradas.data ?? []).map((ficha) => (
        <Paper key={ficha.fichaBajaId} variant="outlined" sx={{ p: 2 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ alignItems: { md: 'center' } }}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontWeight: 700 }}>FB {ficha.fichaBajaId} · Pedido {ficha.numeroDocumento}</Typography>
              <Typography variant="body2" color="text.secondary">Expediente {ficha.numeroExpediente} · {ficha.referenciaObjeto}</Typography>
            </Box>
            <Chip size="small" color={ficha.firmaEspecialista ? 'success' : 'warning'} label={ficha.firmaEspecialista ? 'Especialista firmó' : 'Pendiente Especialista'} />
            <Chip size="small" color={ficha.firmaJefeUei ? 'success' : 'warning'} label={ficha.firmaJefeUei ? 'Jefe UEI firmó' : 'Pendiente Jefe UEI'} />
            <Button variant="outlined" disabled={pdf.isPending} onClick={() => generarPdf(ficha.fichaBajaId)}>Ver PDF</Button>
          </Stack>
        </Paper>
      ))}
      {!id ? (
        <>
          <TextField
            label="Buscar Ficha de Pedido"
            value={busquedaPedido}
            onChange={(e) => setBusquedaPedido(e.target.value)}
            placeholder="Número de pedido o expediente"
            helperText="Ejemplo: 0085-2026-DIRESA-L-HRC-USEG o 07829367"
          />
          {pedidos.isLoading && <Typography color="text.secondary">Buscando pedidos…</Typography>}
          {pedidos.isError && (
            <Alert severity="error">
              {pedidos.error instanceof Error
                ? pedidos.error.message
                : 'No se pudieron consultar las Fichas de Pedido.'}
            </Alert>
          )}
          {pedidos.data?.items.map((pedido) => (
            <Paper key={pedido.fichaPedidoId} variant="outlined" sx={{ p: 2 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 1.5 }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700 }}>
                    FP #{pedido.fichaPedidoId} · {pedido.numeroDocumento}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Expediente {pedido.numeroExpediente} · {pedido.unidadSolicitante.nombre} · {pedido.estado}
                  </Typography>
                </Box>
                <Button
                  variant="contained"
                  onClick={() => {
                    setFp(String(pedido.fichaPedidoId));
                    setBusquedaPedido('');
                    setCodigoPatrimonial('');
                    setBienTecnologicoId('');
                  }}
                >
                  Seleccionar
                </Button>
              </Stack>
            </Paper>
          ))}
          {pedidos.data && pedidos.data.items.length === 0 && (
            <Typography color="text.secondary">No se encontraron Fichas de Pedido.</Typography>
          )}
        </>
      ) : (
        <Alert
          severity="success"
          action={
            <Button color="inherit" size="small" onClick={() => { setFp(''); setCodigoPatrimonial(''); setBienTecnologicoId(''); }}>
              Cambiar
            </Button>
          }
        >
          Ficha de Pedido seleccionada: FP #{id}
        </Alert>
      )}
      {id > 0 && (
        <>
          {fichaPedido.isError && (
            <Alert severity="error">No se encontró la Ficha de Pedido con ese ID.</Alert>
          )}
          {fichaPedido.data?.contenidoPedido?.equipos && (
            <Alert severity="info">
              {codigosDelPedido.length === 1
                ? 'Se encontró un único código patrimonial en el pedido y se cargó automáticamente.'
                : 'El pedido contiene varios equipos; selecciona manualmente el bien correspondiente.'}
            </Alert>
          )}
          <TextField
            label="Buscar por código patrimonial"
            value={codigoVisible}
            onChange={(e) => {
              setCodigoPatrimonial(e.target.value);
              setBienTecnologicoId('');
            }}
            helperText="Se carga desde el pedido cuando hay un único código patrimonial."
          />
          <TextField
            select
            label="Bien inventariado"
            value={bienSeleccionadoId}
            onChange={(e) => setBienTecnologicoId(e.target.value)}
            helperText="Seleccione el bien encontrado o use identificación manual."
          >
            <MenuItem value="">Sin bien inventariado</MenuItem>
            {(bienes.data?.items ?? []).map((bien) => (
              <MenuItem key={bien.bienId} value={bien.bienId}>
                {bien.codigoPatrimonial ?? `Bien ${bien.bienId}`} · {bien.descripcionInstitucional}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Objeto no inventariado"
            value={obj}
            onChange={(e) => setObj(e.target.value)}
          />
          <TextField
            select
            label="Recomendación"
            value={recomendacion}
            onChange={(e) => setRecomendacion(e.target.value)}
          >
            <MenuItem value="DAR_DE_BAJA">Dar de baja</MenuItem>
            <MenuItem value="RECUPERAR">Recuperar</MenuItem>
            <MenuItem value="REASIGNAR">Reasignar</MenuItem>
          </TextField>
          <TextField
            select
            label="Causal"
            value={causal}
            onChange={(e) => setCausal(e.target.value)}
          >
            <MenuItem value="EXCEDENCIA">Estado de excedencia</MenuItem>
            <MenuItem value="OBSOLESCENCIA_TECNICA">Obsolescencia técnica</MenuItem>
            <MenuItem value="REPARACION_ONEROSA">Reparación onerosa</MenuItem>
            <MenuItem value="SINIESTRO_DESTRUCCION">Siniestro o destrucción</MenuItem>
            <MenuItem value="REPOSICION">Reposición</MenuItem>
            <MenuItem value="CHATARRA">Chatarra</MenuItem>
            <MenuItem value="RAEE">RAEE</MenuItem>
          </TextField>
          <TextField
            label="Justificación técnica"
            multiline
            minRows={3}
            value={justificacion}
            onChange={(e) => setJustificacion(e.target.value)}
          />
          <Button
            variant="contained"
            disabled={(!obj && !bienSeleccionadoId) || !recomendacion || !causal || crear.isPending}
            onClick={() => crear.mutate()}
          >
            Crear borrador de FB
          </Button>
        </>
      )}
      {crear.isError && (
        <Alert severity="error">
          No fue posible crear la FB. La FP debe estar EN_PROCESO y requerir FB.
        </Alert>
      )}
      {pdf.isError && (
        <Alert severity="error">
          {pdf.error instanceof Error
            ? pdf.error.message
            : 'No se pudo generar el PDF provisional de la Ficha de Baja.'}
        </Alert>
      )}
      {(list.data ?? []).map((x) => (
        <Button
          key={x.fichaBajaId}
          disabled={pdf.isPending}
          onClick={() => generarPdf(x.fichaBajaId)}
        >
          FB {x.fichaBajaId}: {pdf.isPending ? 'abriendo PDF...' : 'ver PDF'}
        </Button>
      ))}
      <PdfPreviewDialog
        open={Boolean(pdfPreviewUrl)}
        title="Vista previa de Ficha de Baja"
        url={pdfPreviewUrl}
        onClose={() => setPdfPreviewUrl(null)}
      />
    </Stack>
  );
}
