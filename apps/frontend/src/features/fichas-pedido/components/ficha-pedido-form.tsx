import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  FormControlLabel,
  Switch,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { organizacionApi } from '../../organizacion/api/organizacion-api';
import { fichasPedidoApi, type FichaDetalle } from '../api/fichas-pedido-api';
type Props = {
  open: boolean;
  detail?: FichaDetalle | undefined;
  onClose: () => void;
  incidenciaId?: number | undefined;
};
const camposPedido = [
  ['registroDocumento', 'Registro de documento', 100, false],
  ['destinatario', 'A: destinatario', 200, true],
  ['cargoDestinatario', 'Cargo del destinatario', 250, true],
  ['remitente', 'De: remitente', 200, true],
  ['cargoRemitente', 'Cargo del remitente', 250, true],
  ['asunto', 'Asunto', 300, true],
  ['lugar', 'Lugar de emisión', 150, true],
  ['cuerpo', 'Solicitud / cuerpo del pedido', 10000, true],
  ['equipos', 'Equipos y códigos patrimoniales', 3000, true],
  ['lema', 'Lema institucional (opcional)', 300, false],
] as const;
const vacioPedido = {
  registroDocumento: '',
  destinatario: '',
  cargoDestinatario: '',
  remitente: '',
  cargoRemitente: '',
  asunto: '',
  lugar: '',
  cuerpo: '',
  equipos: '',
  lema: '',
};
export function FichaPedidoForm({ open, detail, onClose, incidenciaId }: Props) {
  const [elaborar, setElaborar] = useState(!detail || Boolean(detail.contenidoPedido));
  const [contenido, setContenido] = useState(vacioPedido);
  const q = useQueryClient(),
    [file, setFile] = useState<File | undefined>(),
    [v, setV] = useState({
      numeroDocumento: '',
      numeroExpediente: '',
      fechaEmision: '',
      unidadId: '',
      observaciones: '',
    });
  useEffect(() => {
    let disposed = false;
    queueMicrotask(() => {
      if (disposed) return;
      setFile(undefined);
      setElaborar(!detail || Boolean(detail.contenidoPedido));
      setContenido(detail?.contenidoPedido ?? vacioPedido);
      setV({
        numeroDocumento: detail?.numeroDocumento ?? '',
        numeroExpediente: detail?.numeroExpediente ?? '',
        fechaEmision: detail?.fechaEmision?.slice(0, 10) ?? '',
        unidadId: String(detail?.unidadSolicitante.unidadId ?? ''),
        observaciones: detail?.observaciones ?? '',
      });
    });
    return () => {
      disposed = true;
    };
  }, [detail, open]);
  const units = useQuery({
    queryKey: ['fichas-pedido', 'unidades'],
    queryFn: ({ signal }) => organizacionApi.unidades(1, 100, undefined, signal),
  });
  const save = useMutation({
    mutationFn: () => {
      const f = new FormData();
      Object.entries({ ...v, version: detail?.version }).forEach(([k, x]) => {
        if (x) f.append(k, x);
      });
      const incidencia = detail?.incidenciaId ?? incidenciaId;
      if (incidencia) f.append('incidenciaId', String(incidencia));
      if (detail?.personaSolicitante)
        f.append('personaId', String(detail.personaSolicitante.personaId));
      if (elaborar) f.append('contenidoPedido', JSON.stringify(contenido));
      else if (file) f.append('archivo', file);
      return detail
        ? fichasPedidoApi.actualizar(detail.fichaPedidoId, f)
        : fichasPedidoApi.crear(f);
    },
    onSuccess: () => {
      void q.invalidateQueries({ queryKey: ['fichas-pedido'] });
      onClose();
    },
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="ficha-pedido-title"
    >
      <DialogTitle id="ficha-pedido-title">
        {detail ? 'Editar' : 'Nueva'} Ficha de Pedido
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {save.isError && <Alert severity="error">{save.error.message}</Alert>}
          <FormControlLabel
            control={
              <Switch
                checked={elaborar}
                disabled={Boolean(detail?.contenidoPedido)}
                onChange={(_, checked) => setElaborar(checked)}
              />
            }
            label="Elaborar pedido y generar PDF"
          />
          <Typography variant="body2" color="text.secondary">
            {elaborar
              ? 'Formato institucional: A, DE, asunto, fecha, solicitud y equipos. Completa los datos del pedido; el PDF incluirá los logotipos y un espacio para firma.'
              : 'Registra un pedido externo y conserva su documento original como archivo principal.'}
          </Typography>
          <TextField
            required
            label="Número de documento"
            helperText={
              elaborar
                ? 'Número completo del pedido, incluida la sigla de la dependencia.'
                : undefined
            }
            slotProps={{ htmlInput: { maxLength: 100 } }}
            value={v.numeroDocumento}
            onChange={(e) => setV({ ...v, numeroDocumento: e.target.value })}
          />
          <TextField
            required
            label="Número de expediente"
            slotProps={{ htmlInput: { maxLength: 100 } }}
            value={v.numeroExpediente}
            onChange={(e) => setV({ ...v, numeroExpediente: e.target.value })}
          />
          <TextField
            required
            type="date"
            label="Fecha de emisión"
            slotProps={{ inputLabel: { shrink: true } }}
            value={v.fechaEmision}
            onChange={(e) => setV({ ...v, fechaEmision: e.target.value })}
          />
          <TextField
            required
            select
            label="Dependencia solicitante"
            value={v.unidadId}
            onChange={(e) => setV({ ...v, unidadId: e.target.value })}
          >
            {(units.data?.items ?? [])
              .filter((x) => x.estado === 'ACTIVA')
              .map((x) => (
                <MenuItem key={x.unidadId} value={x.unidadId}>
                  {x.nombreOficial}
                </MenuItem>
              ))}
          </TextField>
          <TextField
            label="Observaciones"
            multiline
            minRows={2}
            value={v.observaciones}
            onChange={(e) => setV({ ...v, observaciones: e.target.value })}
          />
          {elaborar &&
            camposPedido.map(([campo, etiqueta, limite, requerido]) => (
              <TextField
                key={campo}
                label={etiqueta}
                required={requerido}
                value={contenido[campo]}
                multiline={campo === 'cuerpo' || campo === 'equipos'}
                minRows={campo === 'cuerpo' ? 5 : 2}
                slotProps={{ htmlInput: { maxLength: limite } }}
                onChange={(e) => setContenido({ ...contenido, [campo]: e.target.value })}
              />
            ))}
          {elaborar && (
            <Alert severity="info">
              Al guardar se genera el PDF provisional. Escribe cada equipo o código patrimonial en
              una línea. Firma y recepción quedan en blanco; abre el PDF desde el detalle de la
              ficha.
            </Alert>
          )}
          {!elaborar && (
            <Button component="label">
              {file?.name ?? (detail?.archivo ? 'Reemplazar documento' : 'Adjuntar PDF, JPG o PNG')}
              <input
                hidden
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </Button>
          )}
          {!elaborar && !detail && !file && (
            <Alert severity="info">El documento principal es obligatorio.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button
          variant="contained"
          disabled={
            save.isPending ||
            !v.numeroDocumento.trim() ||
            !v.numeroExpediente.trim() ||
            !v.fechaEmision ||
            !v.unidadId ||
            (elaborar
              ? camposPedido.some(([campo, , , requerido]) => requerido && !contenido[campo].trim())
              : !detail && !file)
          }
          onClick={() => save.mutate()}
        >
          Guardar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
