import { Check, Close, PictureAsPdf, Search } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasPedidoApi, type FichaDetalle } from '../api/fichas-pedido-api';
import { fichasSoporteApi } from '../api/fichas-soporte-api';
import { fichasBajaApi, type FichaBajaPendienteFirmaEspecialista } from '../api/fichas-baja-api';
import { actasEntregaApi, type ActaEntrega } from '../../actas-entrega/api/actas-entrega-api';
import { PdfPreviewDialog } from '../components/pdf-preview-dialog';
import { SignaturePadDialog } from '../components/signature-pad-dialog';

function formatFechaEmision(value: string): string {
  const civil = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(civil)) {
    return `${civil.slice(8, 10)}/${civil.slice(5, 7)}/${civil.slice(0, 4)}`;
  }
  return value || 'No consignada';
}

function ApprovalDetail({ value, onClose }: { value: FichaDetalle; onClose: () => void }) {
  const queryClient = useQueryClient();
  const session = useCurrentSession();
  const [pdf, setPdf] = useState<{ title: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [firmaSimuladaLista, setFirmaSimuladaLista] = useState(false);
  const [estadoActual, setEstadoActual] = useState(value.estado);
  const [firmaDialogOpen, setFirmaDialogOpen] = useState(false);
  const [signaturePreviewUrl, setSignaturePreviewUrl] = useState<string | null>(null);
  const [pasoFirmaBaja, setPasoFirmaBaja] = useState<'ESPECIALISTA' | 'JEFE_UEI' | null>(null);
  const soporte = useQuery({
    queryKey: ['aprobacion-ficha-soporte', value.fichaPedidoId],
    queryFn: ({ signal }) => fichasSoporteApi.listar(value.fichaPedidoId, signal),
    enabled: value.requiereFichaSoporte === true,
  });
  const baja = useQuery({
    queryKey: ['aprobacion-ficha-baja', value.fichaPedidoId],
    queryFn: () => fichasBajaApi.listar(value.fichaPedidoId),
    enabled: value.requiereFichaBaja === true,
  });
  const soporteVersiones = useQuery({
    queryKey: ['aprobacion-ficha-soporte-versiones', soporte.data?.[0]?.fichaSoporteTecnicoId],
    queryFn: ({ signal }) =>
      fichasSoporteApi.versiones(soporte.data![0]!.fichaSoporteTecnicoId, signal),
    enabled: Boolean(soporte.data?.length),
  });
  const bajaVersiones = useQuery({
    queryKey: ['aprobacion-ficha-baja-versiones', baja.data?.[0]?.fichaBajaId],
    queryFn: () => fichasBajaApi.versiones(baja.data![0]!.fichaBajaId),
    enabled: Boolean(baja.data?.length),
  });
  const generarBajaPdf = useMutation({
    mutationFn: () => fichasBajaApi.pdf(baja.data![0]!.fichaBajaId),
    onSuccess: (resultado) => {
      const fichaBajaId = baja.data![0]!.fichaBajaId;
      const url = `/api/v1/fichas-baja/${fichaBajaId}/versiones/${resultado.versionId}/archivo`;
      setPdf({ title: 'Ficha de Baja', url });
      setSignaturePreviewUrl(url);
      void queryClient.invalidateQueries({
        queryKey: ['aprobacion-ficha-baja-versiones', fichaBajaId],
      });
    },
  });
  const review = useMutation({
    mutationFn: (decision: 'APROBADA' | 'RECHAZADA') =>
      fichasPedidoApi.revisar(value.fichaPedidoId, decision),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['aprobacion-fichas'] });
      void queryClient.invalidateQueries({ queryKey: ['aprobacion-ficha', value.fichaPedidoId] });
      onClose();
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar la decisión.'),
  });
  const firmarBaja = useMutation({
    mutationFn: ({
      paso,
      firma,
    }: {
      paso: 'ESPECIALISTA' | 'JEFE_UEI';
      firma: { dataUrl: string; x: number; y: number };
    }) => {
      const id = baja.data![0]!.fichaBajaId;
      return paso === 'ESPECIALISTA'
        ? fichasBajaApi.firmaEspecialista(id, firma.dataUrl, firma.x, firma.y)
        : fichasBajaApi.firmaJefeUei(id, firma.dataUrl, firma.x, firma.y);
    },
    onSuccess: (resultado) => {
      const id = baja.data![0]!.fichaBajaId;
      const url = `/api/v1/fichas-baja/${id}/versiones/${resultado.versionId}/archivo`;
      setPdf({ title: 'Ficha de Baja firmada', url });
      setSignaturePreviewUrl(url);
      void queryClient.invalidateQueries({
        queryKey: ['aprobacion-ficha-baja', value.fichaPedidoId],
      });
      void queryClient.invalidateQueries({ queryKey: ['aprobacion-ficha-baja-versiones', id] });
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar la firma de prueba.'),
  });
  const iniciarFirmaBaja = (paso: 'ESPECIALISTA' | 'JEFE_UEI') => {
    const fichaBaja = baja.data?.[0];
    if (!fichaBaja) return;
    const version = bajaVersiones.data?.[0];
    if (version) {
      setSignaturePreviewUrl(
        `/api/v1/fichas-baja/${fichaBaja.fichaBajaId}/versiones/${version.versionId}/archivo`,
      );
      setPasoFirmaBaja(paso);
      return;
    }
    generarBajaPdf.mutate(undefined, {
      onSuccess: (resultado) => {
        setSignaturePreviewUrl(
          `/api/v1/fichas-baja/${fichaBaja.fichaBajaId}/versiones/${resultado.versionId}/archivo`,
        );
        setPasoFirmaBaja(paso);
      },
    });
  };
  const aprobarFirmaSimulada = useMutation({
    mutationFn: (firma: { dataUrl: string; x: number; y: number }) =>
      fichasPedidoApi.aprobarYPrepararFirmaSimulada(
        value.fichaPedidoId,
        firma.dataUrl,
        firma.x,
        firma.y,
      ),
    onSuccess: (resultado) => {
      setFirmaSimuladaLista(true);
      setEstadoActual('ATENDIDO');
      void queryClient.invalidateQueries({ queryKey: ['aprobacion-fichas'] });
      void queryClient.invalidateQueries({ queryKey: ['aprobacion-ficha', value.fichaPedidoId] });
      const versionBaja = resultado.versiones.find((item) => item.tipo === 'BAJA');
      const fichaBaja = baja.data?.[0];
      if (versionBaja && fichaBaja) {
        const fichaBajaId = fichaBaja.fichaBajaId;
        const url = `/api/v1/fichas-baja/${fichaBajaId}/versiones/${versionBaja.versionId}/archivo`;
        setSignaturePreviewUrl(url);
        setPdf({ title: 'Ficha de Baja firmada', url });
        void queryClient.invalidateQueries({
          queryKey: ['aprobacion-ficha-baja-versiones', fichaBajaId],
        });
      }
      const versionSoporte = resultado.versiones.find((item) => item.tipo === 'SOPORTE');
      const fichaSoporte = soporte.data?.[0];
      if (versionSoporte && fichaSoporte) {
        const fichaSoporteId = fichaSoporte.fichaSoporteTecnicoId;
        void queryClient.invalidateQueries({
          queryKey: ['aprobacion-ficha-soporte-versiones', fichaSoporteId],
        });
      }
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : 'No se pudo preparar la firma simulada.'),
  });
  const contenido = (value.contenidoPedido ?? {}) as Record<string, unknown>;
  const fichaBaja = baja.data?.[0];
  const puedeFirmarEspecialista =
    session.data?.permisos.includes('soporte.fichas.baja.firmar.especialista') ?? false;
  const puedeFirmarJefeUei =
    session.data?.permisos.includes('soporte.fichas.baja.firmar.jefe.uei') ?? false;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="lg">
      <DialogTitle>
        <Typography variant="h5" sx={{ fontWeight: 800 }}>
          Ficha de Pedido {value.numeroDocumento}
        </Typography>
        <Typography color="text.secondary">
          Expediente {value.numeroExpediente} · {value.unidadSolicitante.nombre}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          {firmaSimuladaLista && (
            <Alert severity="success">
              Firma simulada completada y aprobada. Estado de la ficha: <b>{estadoActual}</b>. Los
              PDF muestran “SIN VALIDEZ LEGAL”.
            </Alert>
          )}
          <Typography variant="h6">Datos del pedido</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            <Typography>
              <b>Número de pedido:</b> {value.numeroDocumento}
            </Typography>
            <Typography>
              <b>Registro de expediente:</b> {value.numeroExpediente}
            </Typography>
            <Typography>
              <b>Fecha de emisión:</b> {formatFechaEmision(value.fechaEmision)}
            </Typography>
            <Typography>
              <b>Solicitante:</b>{' '}
              {value.personaSolicitante
                ? `${value.personaSolicitante.nombres} ${value.personaSolicitante.apellidos}`
                : 'No consignado'}
            </Typography>
            <Typography>
              <b>Dependencia:</b> {value.unidadSolicitante.nombre}
            </Typography>
            <Typography>
              <b>Asunto:</b> {String(contenido.asunto ?? 'No consignado')}
            </Typography>
          </Box>
          <Divider />
          <Typography variant="h6">Solicitud / cuerpo del pedido</Typography>
          <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
            <Typography>{String(contenido.cuerpo ?? 'No consignado')}</Typography>
          </Box>
          <Typography variant="h6">Equipos y códigos patrimoniales</Typography>
          <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1, whiteSpace: 'pre-wrap' }}>
            <Typography>
              {typeof contenido.equipos === 'string'
                ? contenido.equipos
                : JSON.stringify(contenido.equipos ?? 'No consignado', null, 2)}
            </Typography>
          </Box>
          <Divider />
          <Typography variant="h6">Atención documental</Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
            {value.requiereFichaSoporte === null && value.requiereFichaBaja !== true && (
              <Chip label="Sin definir" color="default" />
            )}
            {value.requiereFichaSoporte === false && value.requiereFichaBaja !== true && (
              <Chip label="Atención simple" color="success" />
            )}
            {value.requiereFichaSoporte === true && (
              <Chip
                label={
                  soporte.data?.length
                    ? 'Ficha de Soporte creada'
                    : 'Ficha de Soporte pendiente de crear'
                }
                color={soporte.data?.length ? 'success' : 'warning'}
              />
            )}
            {value.requiereFichaBaja === true && (
              <Chip
                label={
                  baja.data?.length ? 'Ficha de Baja creada' : 'Ficha de Baja pendiente de crear'
                }
                color={baja.data?.length ? 'success' : 'warning'}
              />
            )}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2, gap: 1 }}>
        <Stack direction="row" spacing={1} sx={{ mr: 'auto', flexWrap: 'wrap' }}>
          {value.archivo && (
            <Button
              startIcon={<PictureAsPdf />}
              onClick={() =>
                setPdf({
                  title: 'Ficha de Pedido',
                  url: `/api/v1/fichas-pedido/${value.fichaPedidoId}/archivo`,
                })
              }
            >
              Ver Ficha de Pedido
            </Button>
          )}
          {soporte.data?.length && soporteVersiones.data?.length ? (
            <Button
              startIcon={<PictureAsPdf />}
              onClick={() => {
                const item = soporte.data![0]!;
                const version = soporteVersiones.data![0]!;
                setPdf({
                  title: 'Ficha de Soporte Técnico',
                  url: fichasSoporteApi.archivoVersion(
                    item.fichaSoporteTecnicoId,
                    version.versionId,
                  ),
                });
              }}
            >
              Ver Ficha de Soporte
            </Button>
          ) : null}
          {baja.data?.length ? (
            <Button
              startIcon={<PictureAsPdf />}
              disabled={generarBajaPdf.isPending}
              onClick={() => {
                const item = baja.data![0]!;
                const version = bajaVersiones.data?.[0];
                if (version)
                  setPdf({
                    title: 'Ficha de Baja',
                    url: `/api/v1/fichas-baja/${item.fichaBajaId}/versiones/${version.versionId}/archivo`,
                  });
                else generarBajaPdf.mutate();
              }}
            >
              Ver Ficha de Baja
            </Button>
          ) : null}
        </Stack>
        <Button
          color="error"
          startIcon={<Close />}
          onClick={() => review.mutate('RECHAZADA')}
          disabled={review.isPending}
        >
          Rechazar
        </Button>
        <Button
          color="success"
          startIcon={<Check />}
          variant="outlined"
          onClick={() => review.mutate('APROBADA')}
          disabled={review.isPending}
        >
          Aprobar
        </Button>
        {fichaBaja ? (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
          >
            <Alert severity="info" sx={{ py: 0.5, flex: 1 }}>
              La Ficha de Baja requiere las firmas del Especialista y del Jefe de la UEI, en
              cualquier orden. El bien no cambia a baja recomendada antes de ambas firmas.
            </Alert>
            {import.meta.env.DEV && puedeFirmarEspecialista && !fichaBaja.firmaEspecialista && (
              <Button
                variant="contained"
                disabled={generarBajaPdf.isPending || firmarBaja.isPending}
                onClick={() => iniciarFirmaBaja('ESPECIALISTA')}
              >
                Firma de prueba: Especialista
              </Button>
            )}
            {import.meta.env.DEV && puedeFirmarJefeUei && !fichaBaja.firmaJefeUei && (
              <Button
                variant="contained"
                disabled={generarBajaPdf.isPending || firmarBaja.isPending}
                onClick={() => iniciarFirmaBaja('JEFE_UEI')}
              >
                Firma de prueba: Jefe UEI
              </Button>
            )}
          </Stack>
        ) : (
          <Button
            variant="contained"
            onClick={() => setFirmaDialogOpen(true)}
            disabled={review.isPending || aprobarFirmaSimulada.isPending || firmaSimuladaLista}
          >
            Aprobar y pasar a firma simulada
          </Button>
        )}
      </DialogActions>
      <PdfPreviewDialog
        open={Boolean(pdf)}
        title={pdf?.title ?? ''}
        url={pdf?.url ?? null}
        onClose={() => setPdf(null)}
      />
      <SignaturePadDialog
        open={firmaDialogOpen}
        previewUrl={signaturePreviewUrl}
        error={
          aprobarFirmaSimulada.isError
            ? aprobarFirmaSimulada.error instanceof Error
              ? aprobarFirmaSimulada.error.message
              : 'No se pudo completar la firma simulada.'
            : null
        }
        pending={aprobarFirmaSimulada.isPending}
        onClose={() => setFirmaDialogOpen(false)}
        onConfirm={(firma) =>
          aprobarFirmaSimulada.mutate(firma, { onSuccess: () => setFirmaDialogOpen(false) })
        }
      />
      <SignaturePadDialog
        open={pasoFirmaBaja !== null}
        previewUrl={signaturePreviewUrl}
        pending={firmarBaja.isPending}
        error={
          firmarBaja.isError
            ? firmarBaja.error instanceof Error
              ? firmarBaja.error.message
              : 'No se pudo registrar la firma de prueba.'
            : null
        }
        initialPosition={pasoFirmaBaja === 'ESPECIALISTA' ? { x: 23, y: 84 } : { x: 50, y: 84 }}
        onClose={() => setPasoFirmaBaja(null)}
        onConfirm={(firma) => {
          const paso = pasoFirmaBaja!;
          firmarBaja.mutate({ paso, firma }, { onSuccess: () => setPasoFirmaBaja(null) });
        }}
      />
    </Dialog>
  );
}

function SpecialistSignatureQueue() {
  const session = useCurrentSession();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<FichaBajaPendienteFirmaEspecialista | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ultimaFirma, setUltimaFirma] = useState<{
    numeroDocumento: string;
    estado: 'PENDIENTE_JEFE_UEI' | 'FIRMAS_COMPLETAS';
  } | null>(null);
  const [actaTarget, setActaTarget] = useState<{
    item: ActaEntrega;
    paso: 'ENTREGADOR' | 'RECEPTOR';
  } | null>(null);
  const canSignDelivery =
    session.data?.permisos.includes('actas.entrega.firmar.entregador') ?? false;
  const canSignReception =
    session.data?.permisos.includes('actas.entrega.firmar.receptor') ?? false;
  const pendientes = useQuery({
    queryKey: ['fichas-baja-pendientes-firma-especialista'],
    queryFn: () => fichasBajaApi.pendientesFirmaEspecialista(),
  });
  const actasEntrega = useQuery({
    queryKey: ['actas-entrega', 'pendientes-entregador'],
    queryFn: ({ signal }) => actasEntregaApi.pendientesEntrega(signal),
    enabled: canSignDelivery,
  });
  const actasRecepcion = useQuery({
    queryKey: ['actas-entrega', 'pendientes-receptor'],
    queryFn: ({ signal }) => actasEntregaApi.pendientesRecepcion(signal),
    enabled: canSignReception,
  });
  const generarPdf = useMutation({
    mutationFn: (item: FichaBajaPendienteFirmaEspecialista) => fichasBajaApi.pdf(item.fichaBajaId),
    onSuccess: (resultado, item) => {
      setPreviewUrl(
        `/api/v1/fichas-baja/${item.fichaBajaId}/versiones/${resultado.versionId}/archivo`,
      );
      setTarget(item);
    },
  });
  const firmar = useMutation({
    mutationFn: (firma: { dataUrl: string; x: number; y: number }) =>
      fichasBajaApi.firmaEspecialista(target!.fichaBajaId, firma.dataUrl, firma.x, firma.y),
    onSuccess: async (resultado) => {
      const item = target;
      setTarget(null);
      setPreviewUrl(null);
      if (item) {
        setUltimaFirma({
          numeroDocumento: item.numeroDocumento,
          estado:
            resultado.estadoFirma === 'FIRMAS_COMPLETAS'
              ? 'FIRMAS_COMPLETAS'
              : 'PENDIENTE_JEFE_UEI',
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fichas-baja-pendientes-firma-especialista'] }),
        queryClient.invalidateQueries({ queryKey: ['fichas-baja-todas'] }),
        queryClient.invalidateQueries({ queryKey: ['aprobacion-fichas'] }),
      ]);
    },
  });
  const firmarActa = useMutation({
    mutationFn: ({
      id,
      paso,
      firmaDataUrl,
    }: {
      id: number;
      paso: 'ENTREGADOR' | 'RECEPTOR';
      firmaDataUrl: string;
    }) =>
      paso === 'ENTREGADOR'
        ? actasEntregaApi.firmaEntregador(id, firmaDataUrl)
        : actasEntregaApi.firmaReceptor(id, firmaDataUrl),
    onSuccess: async () => {
      setActaTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['actas-entrega'] }),
        queryClient.invalidateQueries({ queryKey: ['aprobacion-fichas'] }),
      ]);
    },
  });
  const items = pendientes.data ?? [];
  const actas = [
    ...(actasEntrega.data ?? []).map((item) => ({ item, paso: 'ENTREGADOR' as const })),
    ...(actasRecepcion.data ?? []).map((item) => ({ item, paso: 'RECEPTOR' as const })),
  ].filter(
    (candidate, index, all) =>
      all.findIndex((other) => other.item.actaEntregaId === candidate.item.actaEntregaId) === index,
  );
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Firmas pendientes</Typography>
        <Typography color="text.secondary">
          Solo se muestran los documentos donde usted es participante de la firma.
        </Typography>
      </Box>
      <Alert severity="info">
        Desde esta bandeja no puede aprobar, rechazar ni modificar documentos. Solo puede registrar
        la firma que le corresponde.
      </Alert>
      {ultimaFirma && (
        <Alert severity="success">
          Firma de Especialista registrada para la Ficha de Pedido {ultimaFirma.numeroDocumento}.
          Estado:{' '}
          <b>
            {ultimaFirma.estado === 'FIRMAS_COMPLETAS'
              ? 'Firmas completas'
              : 'Pendiente firma del Jefe UEI'}
          </b>
          .
        </Alert>
      )}
      {pendientes.isError && (
        <Alert severity="error">No fue posible cargar las fichas pendientes de firma.</Alert>
      )}
      {items.map((item) => (
        <Box
          key={item.fichaBajaId}
          sx={{
            p: 2,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            bgcolor: 'background.paper',
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            sx={{ alignItems: { md: 'center' } }}
          >
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontWeight: 800 }}>
                Ficha de Pedido {item.numeroDocumento}
              </Typography>
              <Typography color="text.secondary">
                Expediente {item.numeroExpediente} · {item.referenciaObjeto}
              </Typography>
            </Box>
            <Chip
              size="small"
              color={item.firmaJefeUei ? 'success' : 'default'}
              label={
                item.firmaJefeUei ? 'Firma del Jefe UEI registrada' : 'Firma del Jefe UEI pendiente'
              }
            />
            {import.meta.env.DEV && (
              <Button
                variant="contained"
                disabled={generarPdf.isPending || firmar.isPending}
                onClick={() => generarPdf.mutate(item)}
              >
                Firmar como Especialista
              </Button>
            )}
          </Stack>
        </Box>
      ))}
      {(actasEntrega.isError || actasRecepcion.isError) && (
        <Alert severity="error">No fue posible cargar las Actas de Entrega pendientes de firma.</Alert>
      )}
      {actas.length > 0 && (
        <>
          <Divider />
          <Typography variant="h6">Actas de Entrega pendientes</Typography>
          {actas.map(({ item, paso }) => (
            <Box
              key={item.actaEntregaId}
              sx={{
                p: 2,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                bgcolor: 'background.paper',
              }}
            >
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={2}
                sx={{ alignItems: { md: 'center' } }}
              >
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontWeight: 800 }}>
                    Acta de Entrega N.º {item.actaEntregaId}
                  </Typography>
                  <Typography color="text.secondary">
                    {item.unidadNombre} · {item.ubicacionNombre} · {item.cantidadBienes} ítem(s)
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  color={paso === 'ENTREGADOR' ? 'primary' : 'secondary'}
                  label={paso === 'ENTREGADOR' ? 'Firma como especialista' : 'Confirmar recepción'}
                />
                {import.meta.env.DEV && (
                  <Button
                    variant="contained"
                    disabled={firmarActa.isPending}
                    onClick={() => setActaTarget({ item, paso })}
                  >
                    {paso === 'ENTREGADOR' ? 'Firmar entrega' : 'Confirmar recepción'}
                  </Button>
                )}
              </Stack>
            </Box>
          ))}
        </>
      )}
      {items.length === 0 &&
        actas.length === 0 &&
        !pendientes.isLoading &&
        !actasEntrega.isLoading &&
        !actasRecepcion.isLoading && (
          <Alert severity="success">No tiene documentos pendientes de firma.</Alert>
        )}
      <SignaturePadDialog
        open={target !== null}
        previewUrl={previewUrl}
        pending={firmar.isPending}
        error={
          firmar.isError
            ? firmar.error instanceof Error
              ? firmar.error.message
              : 'No se pudo registrar la firma de prueba.'
            : null
        }
        initialPosition={{ x: 23, y: 84 }}
        onClose={() => {
          setTarget(null);
          setPreviewUrl(null);
        }}
        onConfirm={(firma) => firmar.mutate(firma)}
      />
      <SignaturePadDialog
        open={actaTarget !== null}
        previewUrl={
          actaTarget
            ? actasEntregaApi.pdfParaFirma(actaTarget.item.actaEntregaId)
            : null
        }
        pending={firmarActa.isPending}
        error={
          firmarActa.isError
            ? firmarActa.error instanceof Error
              ? firmarActa.error.message
              : 'No se pudo registrar la firma.'
            : null
        }
        initialPosition={actaTarget?.paso === 'ENTREGADOR' ? { x: 26, y: 78 } : { x: 74, y: 78 }}
        onClose={() => setActaTarget(null)}
        onConfirm={({ dataUrl }) => {
          const target = actaTarget;
          if (target)
            firmarActa.mutate({
              id: target.item.actaEntregaId,
              paso: target.paso,
              firmaDataUrl: dataUrl,
            });
        }}
      />
    </Stack>
  );
}

export default function AprobacionFichasPage() {
  const session = useCurrentSession();
  const canReview =
    session.data?.permisos.includes('soporte.fichas.pedido.aprobar.global') ?? false;
  const canSignAsSpecialist =
    session.data?.permisos.includes('soporte.fichas.baja.firmar.especialista') ?? false;
  const canSignActa =
    session.data?.permisos.includes('actas.entrega.firmar.entregador') ||
    session.data?.permisos.includes('actas.entrega.firmar.receptor') ||
    false;
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState<number>();
  const list = useQuery({
    queryKey: ['aprobacion-fichas', term],
    queryFn: () => fichasPedidoApi.listar(1, 100, term ? { q: term } : {}),
    enabled: canReview,
  });
  const detail = useQuery({
    queryKey: ['aprobacion-ficha', selected],
    queryFn: () => fichasPedidoApi.detalle(selected!),
    enabled: selected !== undefined,
  });
  if (!canReview && (canSignAsSpecialist || canSignActa)) return <SpecialistSignatureQueue />;
  if (!canReview)
    return (
      <Alert severity="warning">
        Módulo disponible para Administrador, Jefe de la UEI y Especialista firmante.
      </Alert>
    );
  const items = list.data?.items ?? [];
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Aprobación de Fichas</Typography>
        <Typography color="text.secondary">
          Revisión, aprobación y firma de Fichas de Pedido.
        </Typography>
      </Box>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <Box
          sx={{
            flex: 1,
            p: 2,
            borderLeft: '4px solid #1976d2',
            borderRadius: 2,
            bgcolor: 'background.paper',
          }}
        >
          <Typography variant="h4">{items.length}</Typography>
          <Typography color="text.secondary">Total de fichas</Typography>
        </Box>
        <Box
          sx={{
            flex: 1,
            p: 2,
            borderLeft: '4px solid #ed9b00',
            borderRadius: 2,
            bgcolor: 'background.paper',
          }}
        >
          <Typography variant="h4">
            {items.filter((x) => x.estado !== 'ATENDIDO').length}
          </Typography>
          <Typography color="text.secondary">Pendientes de revisión</Typography>
        </Box>
        <Box
          sx={{
            flex: 1,
            p: 2,
            borderLeft: '4px solid #2e7d32',
            borderRadius: 2,
            bgcolor: 'background.paper',
          }}
        >
          <Typography variant="h4">
            {items.filter((x) => x.estado === 'ATENDIDO').length}
          </Typography>
          <Typography color="text.secondary">Atendidas</Typography>
        </Box>
      </Stack>
      <Stack
        component="form"
        direction={{ xs: 'column', md: 'row' }}
        spacing={1}
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextField
          fullWidth
          placeholder="Buscar por documento o expediente"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
        />
        <Button type="submit" startIcon={<Search />}>
          Buscar
        </Button>
      </Stack>
      {list.isError && <Alert severity="error">No fue posible cargar las fichas.</Alert>}
      {items.map((item) => (
        <Box
          key={item.fichaPedidoId}
          onClick={() => setSelected(item.fichaPedidoId)}
          sx={{
            p: 2,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            cursor: 'pointer',
            bgcolor: 'background.paper',
            '&:hover': { borderColor: 'primary.main' },
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            sx={{ alignItems: { md: 'center' } }}
          >
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontWeight: 800 }}>{item.numeroDocumento}</Typography>
              <Typography color="text.secondary">
                Expediente {item.numeroExpediente} · {item.unidadSolicitante.nombre}
              </Typography>
            </Box>
            <Box sx={{ minWidth: { md: 135 }, textAlign: { md: 'right' } }}>
              <Typography variant="caption" color="text.secondary">
                Fecha de emisión
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {formatFechaEmision(item.fechaEmision)}
              </Typography>
            </Box>
            <Chip
              label={item.estado.replace('_', ' ')}
              color={item.estado === 'ATENDIDO' ? 'success' : 'warning'}
              size="small"
            />
            <Button>Ver</Button>
          </Stack>
        </Box>
      ))}
      {detail.data && <ApprovalDetail value={detail.data} onClose={() => setSelected(undefined)} />}
    </Stack>
  );
}
