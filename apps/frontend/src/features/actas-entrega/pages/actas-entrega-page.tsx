import { Add, AssignmentTurnedIn, Draw, PictureAsPdf } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { RemotePersonSelector } from '../../inventario/components/remote-person-selector';
import { RemoteOrganizationSelector } from '../../organizacion/components/remote-organization-selector';
import { PdfPreviewDialog } from '../../fichas-pedido/components/pdf-preview-dialog';
import { SignaturePadDialog } from '../../fichas-pedido/components/signature-pad-dialog';
import { actasEntregaApi } from '../api/actas-entrega-api';

export default function ActasEntregaPage(): React.JSX.Element {
  const session = useCurrentSession(),
    client = useQueryClient();
  const [open, setOpen] = useState(false),
    [unidad, setUnidad] = useState<number | null>(null),
    [ubicacion, setUbicacion] = useState<number | null>(null),
    [receptor, setReceptor] = useState<number | null>(null),
    [entregador, setEntregador] = useState<number | null>(null),
    [cantidad, setCantidad] = useState(0),
    [codigos, setCodigos] = useState<string[]>([]),
    [observaciones, setObservaciones] = useState(''),
    [actaGuardada, setActaGuardada] = useState<{
      id: number;
      enviadaAFirmas: boolean;
    } | null>(null),
    [pdf, setPdf] = useState<string | null>(null),
    [signatureTarget, setSignatureTarget] = useState<{ id: number; paso: 'ENTREGADOR' | 'RECEPTOR' } | null>(null);
  const permissions = session.data?.permisos ?? [];
  const canRead = permissions.includes('actas.entrega.consultar'),
    isAdministrator = session.data?.roles.some((rol) => rol.codigo === 'administrador') ?? false,
    canSignDelivery = permissions.includes('actas.entrega.firmar.entregador'),
    canSignReception = permissions.includes('actas.entrega.firmar.receptor'),
    canCreate = permissions.includes('actas.entrega.crear') && (canSignDelivery || isAdministrator),
    canPrepare = permissions.includes('actas.entrega.preparar') && (canSignDelivery || isAdministrator);
  const close = () => {
    setOpen(false);
    setUnidad(null);
    setUbicacion(null);
    setReceptor(null);
    setEntregador(null);
    setCantidad(0);
    setCodigos([]);
    setObservaciones('');
  };
  const list = useQuery({
    queryKey: ['actas-entrega'],
    queryFn: ({ signal }) => actasEntregaApi.listar(signal),
    enabled: canRead,
  });
  const pendientesEntrega = useQuery({
    queryKey: ['actas-entrega', 'pendientes-entregador'],
    queryFn: ({ signal }) => actasEntregaApi.pendientesEntrega(signal),
    enabled: canSignDelivery,
  });
  const entregadoresDisponibles = useQuery({
    queryKey: ['actas-entrega', 'entregadores-disponibles'],
    queryFn: ({ signal }) => actasEntregaApi.entregadoresDisponibles(signal),
    enabled: isAdministrator && open,
  });
  const pendientesRecepcion = useQuery({
    queryKey: ['actas-entrega', 'pendientes-receptor'],
    queryFn: ({ signal }) => actasEntregaApi.pendientesRecepcion(signal),
    enabled: canSignReception,
  });
  const create = useMutation({
    mutationFn: actasEntregaApi.crear,
    onSuccess: async (resultado) => {
      let enviadaAFirmas = false;
      try {
        await actasEntregaApi.preparar(resultado.actaEntregaId);
        enviadaAFirmas = true;
      } catch {
        // El borrador ya fue creado. El aviso indica claramente si falta prepararlo.
      }
      void client.invalidateQueries({ queryKey: ['actas-entrega'] });
      setActaGuardada({ id: resultado.actaEntregaId, enviadaAFirmas });
      close();
    },
  });
  const preparar = useMutation({
    mutationFn: actasEntregaApi.preparar,
    onSuccess: () => void client.invalidateQueries({ queryKey: ['actas-entrega'] }),
  });
  const firmar = useMutation({
    mutationFn: ({ id, paso, firmaDataUrl }: { id: number; paso: 'ENTREGADOR' | 'RECEPTOR'; firmaDataUrl: string }) =>
      paso === 'ENTREGADOR' ? actasEntregaApi.firmaEntregador(id, firmaDataUrl) : actasEntregaApi.firmaReceptor(id, firmaDataUrl),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['actas-entrega'] });
      setSignatureTarget(null);
    },
  });
  if (!canRead && !canSignDelivery && !canSignReception)
    return <Alert severity="error">No tienes permiso para consultar ni firmar Actas de Entrega.</Alert>;
  const pendientesEntregaIds = new Set((pendientesEntrega.data ?? []).map((item) => item.actaEntregaId));
  const pendientesRecepcionIds = new Set((pendientesRecepcion.data ?? []).map((item) => item.actaEntregaId));
  const actasVisibles = canRead
    ? list.data ?? []
    : [...(pendientesEntrega.data ?? []), ...(pendientesRecepcion.data ?? [])].filter(
        (item, index, items) => items.findIndex((candidate) => candidate.actaEntregaId === item.actaEntregaId) === index,
      );
  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
        <div>
          <Typography color="text.secondary" variant="caption" sx={{ fontWeight: 700 }}>Documentos y firma&nbsp;&nbsp;/&nbsp;&nbsp;Actas de entrega</Typography>
          <Typography variant="h4">Actas de Entrega</Typography>
          <Typography color="text.secondary">
            {canRead ? 'Entrega, recepción y formalización de equipos y accesorios.' : 'Actas pendientes de tu firma como participante.'}
          </Typography>
        </div>
        {canCreate && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => {
              setActaGuardada(null);
              setOpen(true);
            }}
          >
            Nueva acta
          </Button>
        )}
      </Stack>
      {actaGuardada !== null && (
        <Alert severity={actaGuardada.enviadaAFirmas ? 'success' : 'warning'} onClose={() => setActaGuardada(null)}>
          {actaGuardada.enviadaAFirmas ? (
            <>
              El Acta de Entrega N.º {actaGuardada.id} se guardó y fue enviada a firmas. El
              especialista asignado y el receptor la verán únicamente en su bandeja de firmas
              pendientes.
            </>
          ) : (
            <>
              El Acta de Entrega N.º {actaGuardada.id} se guardó como borrador, pero aún debe
              prepararse para enviarla a las firmas.
            </>
          )}
        </Alert>
      )}
      {(list.isError || pendientesEntrega.isError || pendientesRecepcion.isError || entregadoresDisponibles.isError || preparar.isError || firmar.isError) && <Alert severity="error">{list.error?.message ?? pendientesEntrega.error?.message ?? pendientesRecepcion.error?.message ?? entregadoresDisponibles.error?.message ?? preparar.error?.message ?? firmar.error?.message}</Alert>}
      {!list.isPending && !pendientesEntrega.isPending && !pendientesRecepcion.isPending && actasVisibles.length === 0 && <Alert severity="info">No hay Actas pendientes para este acceso.</Alert>}
      {actasVisibles.map((a) => (
        <Paper key={a.actaEntregaId} variant="outlined" sx={{ p: 2, borderRadius: 2.5, borderLeft: '4px solid', borderLeftColor: 'primary.main', boxShadow: '0 6px 20px rgba(13,54,82,.04)' }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between' }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Box sx={{ display: 'grid', placeItems: 'center', width: 42, height: 42, borderRadius: 2, bgcolor: 'rgba(7,89,133,.10)', color: 'primary.main' }}><AssignmentTurnedIn /></Box>
              <Box><Typography sx={{ fontWeight: 800 }}>Acta de entrega N.º {a.actaEntregaId}</Typography><Typography variant="body2" color="text.secondary">{a.unidadNombre} · {a.ubicacionNombre}</Typography><Stack direction="row" spacing={.75} sx={{ mt: .75, flexWrap: 'wrap', rowGap: .75 }}><Chip size="small" color={a.estado === 'FORMALIZADA' ? 'success' : a.estado === 'PREPARADA' ? 'warning' : 'default'} label={a.estado === 'FORMALIZADA' ? 'Formalizada' : a.estado === 'PREPARADA' ? 'Pendiente de firmas' : 'Borrador'} /><Chip size="small" color={a.firmaEntregador ? 'success' : 'default'} label={a.firmaEntregador ? 'Especialista firmó' : 'Pendiente especialista'} /><Chip size="small" color={a.firmaReceptor ? 'success' : 'default'} label={a.firmaReceptor ? 'Empleado firmó' : 'Pendiente empleado'} /></Stack></Box>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {canPrepare && a.estado === 'BORRADOR' && <Button variant="contained" onClick={() => preparar.mutate(a.actaEntregaId)} disabled={preparar.isPending}>Preparar para firmas</Button>}
              {pendientesEntregaIds.has(a.actaEntregaId) && <Button variant="contained" color="primary" startIcon={<Draw />} onClick={() => setSignatureTarget({ id: a.actaEntregaId, paso: 'ENTREGADOR' })}>Firmar entrega</Button>}
              {pendientesRecepcionIds.has(a.actaEntregaId) && <Button variant="contained" color="primary" startIcon={<Draw />} onClick={() => setSignatureTarget({ id: a.actaEntregaId, paso: 'RECEPTOR' })}>Confirmar recepción</Button>}
              <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={() => setPdf(actasEntregaApi.pdfProvisional(a.actaEntregaId))}>Ver PDF</Button>
            </Stack>
          </Stack>
        </Paper>
      ))}
      <Dialog open={open} onClose={close} fullWidth maxWidth="md">
        <DialogTitle>Nueva Acta de Entrega</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {create.isError && <Alert severity="error">{create.error.message}</Alert>}
            <Alert severity="info">
              {isAdministrator
                ? 'La fecha se registrará al guardar. Seleccione al especialista de turno: esa persona firmará la entrega.'
                : 'La fecha de entrega se registrará automáticamente al guardar.'}
            </Alert>
            {isAdministrator && (
              <FormControl required fullWidth>
                <InputLabel id="entregador-label">Especialista entregador</InputLabel>
                <Select
                  labelId="entregador-label"
                  label="Especialista entregador"
                  value={entregador ?? ''}
                  onChange={(event) => setEntregador(Number(event.target.value))}
                >
                  {(entregadoresDisponibles.data ?? []).map((persona) => (
                    <MenuItem key={persona.personaId} value={persona.personaId}>
                      {persona.nombre} · turno {persona.codigoTurno}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            <RemoteOrganizationSelector
              kind="unidad"
              label="Unidad destino"
              value={unidad}
              onChange={setUnidad}
              required
            />
            <RemoteOrganizationSelector
              kind="ubicacion"
              label="Ubicación destino"
              value={ubicacion}
              onChange={setUbicacion}
              required
            />
            <RemotePersonSelector
              label="Responsable receptor"
              value={receptor}
              unidadId={unidad}
              effectiveAt={new Date().toISOString()}
              onChange={setReceptor}
              disabled={unidad === null}
            />
            <TextField
              label="¿Cuántos equipos o accesorios vas a ingresar?"
              type="number"
              value={cantidad || ''}
              onChange={(e) => {
                const n = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                setCantidad(n);
                setCodigos((current) => Array.from({ length: n }, (_, i) => current[i] ?? ''));
              }}
              helperText="Ingrese el código patrimonial exacto de cada equipo o accesorio individual."
            />
            {codigos.map((codigo, index) => (
              <TextField
                key={index}
                label={`Ítem ${index + 1} · Código patrimonial`}
                value={codigo}
                onChange={(e) =>
                  setCodigos((current) => current.map((x, i) => (i === index ? e.target.value : x)))
                }
                required
              />
            ))}
            <TextField
              label="Observaciones"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={
              create.isPending ||
              !unidad ||
              !ubicacion ||
              !receptor ||
              (isAdministrator && !entregador) ||
              !codigos.length ||
              codigos.some((x) => !x.trim())
            }
            onClick={() =>
              unidad &&
              ubicacion &&
              receptor &&
              create.mutate({
                unidadDestinoId: unidad,
                ubicacionDestinoId: ubicacion,
                receptorPersonaId: receptor,
                ...(isAdministrator && entregador ? { entregadorPersonaId: entregador } : {}),
                items: codigos.map((codigoPatrimonial) => ({ codigoPatrimonial })),
                ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
              })
            }
          >
            Guardar borrador
          </Button>
        </DialogActions>
      </Dialog>
      <PdfPreviewDialog
        open={Boolean(pdf)}
        title="Vista previa de Acta de Entrega"
        url={pdf}
        onClose={() => setPdf(null)}
      />
      <SignaturePadDialog
        open={signatureTarget !== null}
        pending={firmar.isPending}
        previewUrl={signatureTarget ? actasEntregaApi.pdfProvisional(signatureTarget.id) : null}
        error={firmar.isError ? firmar.error.message : null}
        initialPosition={signatureTarget?.paso === 'ENTREGADOR' ? { x: 26, y: 78 } : { x: 74, y: 78 }}
        onClose={() => setSignatureTarget(null)}
        onConfirm={({ dataUrl }) => {
          const target = signatureTarget;
          if (target) firmar.mutate({ id: target.id, paso: target.paso, firmaDataUrl: dataUrl });
        }}
      />
    </Stack>
  );
}
