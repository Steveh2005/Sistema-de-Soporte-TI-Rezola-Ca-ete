import { Add, DescriptionOutlined, PictureAsPdf } from '@mui/icons-material';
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
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasSoporteApi, type FsInput } from '../api/fichas-soporte-api';
import { fichasBajaApi } from '../api/fichas-baja-api';
import { inventarioApi } from '../../inventario/api/inventario-api';
import { FichasBajaPanel } from './fichas-baja-panel';
import { FichaSoporteDetail } from './ficha-soporte-detail';
import { PdfPreviewDialog } from './pdf-preview-dialog';
import { SignaturePadDialog } from './signature-pad-dialog';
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
  requiereBaja,
}: {
  fichaPedidoId: number;
  estado: string;
  requiere: boolean | null;
  requiereBaja?: boolean | null | undefined;
}) {
  const navigate = useNavigate();
  const s = useCurrentSession(),
    qc = useQueryClient(),
    [open, setOpen] = useState(false),
    [v, setV] = useState(empty()),
    [busquedaBien, setBusquedaBien] = useState(''),
    [bienTecnologicoId, setBienTecnologicoId] = useState(''),
    [detailId, setDetailId] = useState<number | null>(null),
    [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [tipoAtencion, setTipoAtencion] = useState<'none' | 'simple' | 'soporte' | 'baja'>(
    requiereBaja ? 'baja' : requiere ? 'soporte' : requiere === null ? 'none' : 'simple',
  );
  useEffect(() => {
    setTipoAtencion(
      requiereBaja ? 'baja' : requiere ? 'soporte' : requiere === null ? 'none' : 'simple',
    );
  }, [requiere, requiereBaja]);
  const p = (x: string) => s.data?.permisos.includes(x) ?? false;
  const list = useQuery({
    queryKey: ['fichas-soporte', fichaPedidoId],
    queryFn: ({ signal }) => fichasSoporteApi.listar(fichaPedidoId, signal),
    enabled: p('soporte.fichas.soporte.consultar'),
  });
  const bienes = useQuery({
    queryKey: ['bienes-selector-soporte', busquedaBien],
    queryFn: () => inventarioApi.bienes(1, 25, busquedaBien || undefined),
    enabled:
      open &&
      estado === 'EN_PROCESO' &&
      p('soporte.fichas.soporte.crear') &&
      p('inventario.bienes.consultar'),
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['fichas-soporte', fichaPedidoId] });
    void qc.invalidateQueries({ queryKey: ['fichas-pedido', fichaPedidoId] });
  };
  const req = useMutation({
    mutationFn: (x: boolean) => fichasSoporteApi.requisito(fichaPedidoId, x),
    onSuccess: refresh,
  });
  const reqBaja = useMutation({
    mutationFn: (x: boolean) => fichasBajaApi.requisito(fichaPedidoId, x),
    onSuccess: refresh,
  });
  const create = useMutation({
    mutationFn: () =>
      fichasSoporteApi.crear(fichaPedidoId, {
        ...v,
        ...(bienTecnologicoId ? { bienTecnologicoId: Number(bienTecnologicoId) } : {}),
      }),
    onSuccess: () => {
      setOpen(false);
      setV(empty());
      setBienTecnologicoId('');
      setBusquedaBien('');
      refresh();
      navigate('/administracion/aprobacion-fichas');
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
    mutationFn: ({
      id,
      firmaDataUrl,
      firmaX,
      firmaY,
    }: {
      id: number;
      firmaDataUrl: string;
      firmaX: number;
      firmaY: number;
    }) => fichasSoporteApi.firmaSimulada(id, firmaDataUrl, firmaX, firmaY),
    onSuccess: (result, variables) => {
      const { id } = variables;
      setPdfPreviewUrl(fichasSoporteApi.archivoVersion(id, result.versionId));
      void qc.invalidateQueries({ queryKey: ['ficha-soporte', id, 'versiones'] });
    },
  });
  const [signatureTarget, setSignatureTarget] = useState<number | null>(null);
  if (!p('soporte.fichas.soporte.consultar')) return null;
  return (
    <Stack spacing={1.5} sx={{ mt: 2, borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
      <Typography variant="subtitle1">Fichas de Soporte Técnico</Typography>
      {estado !== 'ATENDIDO' && p('soporte.fichas.pedido.definir.requisito.fs') && (
        <TextField
          select
          label="Tipo de atención documental"
          value={
            tipoAtencion === 'none'
              ? ''
              : tipoAtencion === 'baja'
                ? 'baja'
                : tipoAtencion === 'soporte'
                  ? 'soporte'
                  : 'no'
          }
          onChange={(e) => {
            const value = e.target.value;
            setTipoAtencion(
              value === 'baja'
                ? 'baja'
                : value === 'soporte'
                  ? 'soporte'
                  : value === 'no'
                    ? 'simple'
                    : 'none',
            );
            if (value === 'baja') {
              req.mutate(false);
              reqBaja.mutate(true);
            } else {
              reqBaja.mutate(false);
              req.mutate(value === 'soporte');
            }
          }}
          helperText="Debe definirse antes del cierre técnico."
        >
          <MenuItem value="">Sin definir</MenuItem>
          <MenuItem value="no">Atención simple</MenuItem>
          <MenuItem value="soporte">Requiere Ficha de Soporte</MenuItem>
          <MenuItem value="baja">Requiere Ficha de Baja</MenuItem>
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
              onClick={() => setSignatureTarget(x.fichaSoporteTecnicoId)}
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
      {tipoAtencion === 'baja' && (
        <FichasBajaPanel fichaPedidoId={fichaPedidoId} estado={estado} embedded />
      )}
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
            {p('inventario.bienes.consultar') && (
              <>
                <TextField
                  label="Buscar bien inventariado"
                  value={busquedaBien}
                  onChange={(e) => setBusquedaBien(e.target.value)}
                  helperText="Busca por código patrimonial, código de inventario, serie o descripción."
                />
                <TextField
                  select
                  label="Bien inventariado"
                  value={bienTecnologicoId}
                  onChange={(e) => {
                    setBienTecnologicoId(e.target.value);
                    if (e.target.value)
                      setV((current) => ({ ...current, identificacionManual: '' }));
                  }}
                  helperText="Al seleccionarlo, el PDF toma del inventario los códigos, tipo, marca, modelo, serie, condición, estado, responsable y ambiente vigentes en la fecha de intervención."
                >
                  <MenuItem value="">Sin bien inventariado</MenuItem>
                  {(bienes.data?.items ?? []).map((bien) => (
                    <MenuItem key={bien.bienId} value={bien.bienId}>
                      {bien.codigoPatrimonial ?? `Bien ${bien.bienId}`} ·{' '}
                      {bien.descripcionInstitucional}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
            {bienTecnologicoId && (
              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'action.hover' }}>
                <Typography variant="body2">
                  El detalle del bien se obtiene de Inventario y queda incluido en el snapshot del
                  PDF generado.
                </Typography>
              </Paper>
            )}
            <TextField
              required={!bienTecnologicoId}
              disabled={Boolean(bienTecnologicoId)}
              label="Identificación manual (solo si no está inventariado)"
              value={v.identificacionManual}
              onChange={(e) => setV({ ...v, identificacionManual: e.target.value })}
              helperText="No se debe duplicar un bien que ya existe en Inventario."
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
              label="Recomendación técnica / solución o resultado"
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
            disabled={(!v.identificacionManual && !bienTecnologicoId) || create.isPending}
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
      <SignaturePadDialog
        open={signatureTarget !== null}
        pending={firmaSimulada.isPending}
        onClose={() => setSignatureTarget(null)}
        onConfirm={({ dataUrl, x, y }) => {
          const id = signatureTarget!;
          firmaSimulada.mutate(
            { id, firmaDataUrl: dataUrl, firmaX: x, firmaY: y },
            { onSuccess: () => setSignatureTarget(null) },
          );
        }}
      />
    </Stack>
  );
}
