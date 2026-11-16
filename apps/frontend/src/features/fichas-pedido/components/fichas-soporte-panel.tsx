import { Add, DescriptionOutlined, PictureAsPdf } from '@mui/icons-material';
import {
  Alert,
  Button,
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
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasSoporteApi, type FsInput } from '../api/fichas-soporte-api';
import { FichaSoporteDetail } from './ficha-soporte-detail';
import { PdfPreviewDialog } from './pdf-preview-dialog';
const empty = (): FsInput => ({
  fechaIntervencion: new Date().toISOString().slice(0, 10),
  identificacionManual: '',
  caracteristicasManual: '',
  problemaReportado: '',
  diagnostico: '',
  trabajoRealizado: '',
  solucionResultado: '',
  observaciones: '',
});
export function FichasSoportePanel({
  fichaPedidoId,
  estado,
  requiere,
}: {
  fichaPedidoId: number;
  estado: string;
  requiere: boolean | null;
}) {
  const s = useCurrentSession(),
    qc = useQueryClient(),
    [open, setOpen] = useState(false),
    [v, setV] = useState(empty()),
    [detailId, setDetailId] = useState<number | null>(null),
    [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const p = (x: string) => s.data?.permisos.includes(x) ?? false;
  const list = useQuery({
    queryKey: ['fichas-soporte', fichaPedidoId],
    queryFn: ({ signal }) => fichasSoporteApi.listar(fichaPedidoId, signal),
    enabled: p('soporte.fichas.soporte.consultar'),
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['fichas-soporte', fichaPedidoId] });
    void qc.invalidateQueries({ queryKey: ['fichas-pedido', fichaPedidoId] });
  };
  const req = useMutation({
    mutationFn: (x: boolean) => fichasSoporteApi.requisito(fichaPedidoId, x),
    onSuccess: refresh,
  });
  const create = useMutation({
    mutationFn: () => fichasSoporteApi.crear(fichaPedidoId, v),
    onSuccess: () => {
      setOpen(false);
      setV(empty());
      refresh();
    },
  });
  const pdf = useMutation({
    mutationFn: (id: number) => fichasSoporteApi.pdf(id),
    onSuccess: (result, id) => {
      setPdfPreviewUrl(fichasSoporteApi.archivoVersion(id, result.versionId));
      void qc.invalidateQueries({ queryKey: ['ficha-soporte', id, 'versiones'] });
    },
  });
  const firmaSimulada = useMutation({
    mutationFn: (id: number) => fichasSoporteApi.firmaSimulada(id),
    onSuccess: (result, id) => {
      setPdfPreviewUrl(fichasSoporteApi.archivoVersion(id, result.versionId));
      void qc.invalidateQueries({ queryKey: ['ficha-soporte', id, 'versiones'] });
    },
  });
  if (!p('soporte.fichas.soporte.consultar')) return null;
  return (
    <Stack spacing={1.5} sx={{ mt: 2, borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
      <Typography variant="subtitle1">Fichas de Soporte Técnico</Typography>
      {estado !== 'ATENDIDO' && p('soporte.fichas.pedido.definir.requisito.fs') && (
        <TextField
          select
          label="Tipo de atención documental"
          value={requiere === null ? '' : requiere ? 'si' : 'no'}
          onChange={(e) => req.mutate(e.target.value === 'si')}
          helperText="Debe definirse antes del cierre técnico."
        >
          <MenuItem value="">Sin definir</MenuItem>
          <MenuItem value="no">Atención simple</MenuItem>
          <MenuItem value="si">Requiere Ficha de Soporte</MenuItem>
        </TextField>
      )}
      {requiere && (
        <Alert severity="info">
          La FP permanece en proceso hasta completar el flujo documental y firmas institucionales.
        </Alert>
      )}
      {create.isError && (
        <Alert severity="error">No se pudo guardar la FS. Verifique los datos y permisos.</Alert>
      )}
      {pdf.isError && (
        <Alert severity="error">
          {pdf.error instanceof Error
            ? pdf.error.message
            : 'No se pudo generar el PDF provisional.'}
        </Alert>
      )}
      {estado === 'EN_PROCESO' && requiere && p('soporte.fichas.soporte.crear') && (
        <Button startIcon={<Add />} variant="outlined" onClick={() => setOpen(true)}>
          Crear Ficha de Soporte
        </Button>
      )}
      {(list.data ?? []).map((x) => (
        <Stack
          key={x.fichaSoporteTecnicoId}
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center' }}
        >
          <Typography sx={{ flex: 1 }}>
            FS {x.fichaSoporteTecnicoId} ·{' '}
            {x.identificacionManual ??
              `Referencia inventario ${x.bienTecnologicoId ?? x.componenteAccesorioId}`}
          </Typography>
          {p('soporte.fichas.soporte.generar.pdf') && (
            <Button
              size="small"
              startIcon={<PictureAsPdf />}
              disabled={pdf.isPending || firmaSimulada.isPending}
              onClick={() => pdf.mutate(x.fichaSoporteTecnicoId)}
            >
              {pdf.isPending && pdf.variables === x.fichaSoporteTecnicoId
                ? 'Generando PDF…'
                : 'Generar PDF'}
            </Button>
          )}
          {import.meta.env.DEV && p('soporte.fichas.soporte.generar.pdf') && (
            <Button
              size="small"
              disabled={pdf.isPending || firmaSimulada.isPending}
              onClick={() => firmaSimulada.mutate(x.fichaSoporteTecnicoId)}
            >
              Firma de prueba
            </Button>
          )}
          <Button
            size="small"
            startIcon={<DescriptionOutlined />}
            disabled={pdf.isPending || firmaSimulada.isPending}
            onClick={() => setDetailId(x.fichaSoporteTecnicoId)}
          >
            Detalle
          </Button>
        </Stack>
      ))}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Nueva Ficha de Soporte Técnico</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 1 }}>
            {create.isError && (
              <Alert severity="error" role="alert">
                {create.error instanceof Error
                  ? create.error.message
                  : 'No se pudo guardar la Ficha de Soporte.'}
              </Alert>
            )}
            <TextField
              required
              type="date"
              label="Fecha de intervención"
              slotProps={{ inputLabel: { shrink: true } }}
              value={v.fechaIntervencion}
              onChange={(e) => setV({ ...v, fechaIntervencion: e.target.value })}
            />
            <TextField
              required
              label="Equipo o componente no inventariado"
              value={v.identificacionManual}
              onChange={(e) => setV({ ...v, identificacionManual: e.target.value })}
              helperText="Para pruebas: consigne identificación manual."
            />
            <TextField
              label="Características"
              multiline
              minRows={2}
              value={v.caracteristicasManual}
              onChange={(e) => setV({ ...v, caracteristicasManual: e.target.value })}
            />
            <TextField
              label="Problema reportado"
              multiline
              minRows={2}
              value={v.problemaReportado}
              onChange={(e) => setV({ ...v, problemaReportado: e.target.value })}
            />
            <TextField
              label="Diagnóstico técnico"
              multiline
              minRows={2}
              value={v.diagnostico}
              onChange={(e) => setV({ ...v, diagnostico: e.target.value })}
            />
            <TextField
              label="Trabajo realizado"
              multiline
              minRows={2}
              value={v.trabajoRealizado}
              onChange={(e) => setV({ ...v, trabajoRealizado: e.target.value })}
            />
            <TextField
              label="Solución o resultado"
              multiline
              minRows={2}
              value={v.solucionResultado}
              onChange={(e) => setV({ ...v, solucionResultado: e.target.value })}
            />
            <TextField
              label="Observaciones"
              multiline
              minRows={2}
              value={v.observaciones}
              onChange={(e) => setV({ ...v, observaciones: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={!v.identificacionManual || create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending ? 'Guardando...' : 'Guardar borrador'}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        aria-labelledby="ficha-soporte-detalle"
        fullWidth
        maxWidth="md"
      >
        <DialogTitle id="ficha-soporte-detalle">Ficha de Soporte Técnico #{detailId}</DialogTitle>
        <DialogContent dividers>
          {detailId !== null && <FichaSoporteDetail id={detailId} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailId(null)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
      <PdfPreviewDialog
        open={Boolean(pdfPreviewUrl)}
        title="Vista previa de Ficha de Soporte"
        url={pdfPreviewUrl}
        onClose={() => setPdfPreviewUrl(null)}
      />
    </Stack>
  );
}
