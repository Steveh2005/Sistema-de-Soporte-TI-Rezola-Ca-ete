import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasBajaApi } from '../api/fichas-baja-api';
import { PdfPreviewDialog } from './pdf-preview-dialog';

export function FichasBajaPanel({
  fichaPedidoId,
  estado,
}: {
  fichaPedidoId: number;
  estado: string;
}) {
  const session = useCurrentSession(),
    qc = useQueryClient(),
    [fechaEvaluacion, setFechaEvaluacion] = useState(new Date().toISOString().slice(0, 10)),
    [bienTecnologicoId, setBienTecnologicoId] = useState(''),
    [manual, setManual] = useState(''),
    [justificacion, setJustificacion] = useState(''),
    [caracteristicas, setCaracteristicas] = useState(''),
    [diagnostico, setDiagnostico] = useState(''),
    [observaciones, setObservaciones] = useState(''),
    [recomendacion, setRecomendacion] = useState(''),
    [causales, setCausales] = useState<string[]>([]),
    [otros, setOtros] = useState(''),
    [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const can = (p: string) => session.data?.permisos.includes(p) ?? false;
  const list = useQuery({
    queryKey: ['fichas-baja', fichaPedidoId],
    queryFn: () => fichasBajaApi.listar(fichaPedidoId),
    enabled: can('soporte.fichas.baja.consultar'),
  });
  const requisito = useMutation({
    mutationFn: (v: boolean) => fichasBajaApi.requisito(fichaPedidoId, v),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['fichas-pedido'] }),
  });
  const crear = useMutation({
    mutationFn: () =>
      fichasBajaApi.crear(fichaPedidoId, {
        fechaEvaluacion,
        justificacionBaja: justificacion,
        recomendacion: recomendacion as 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR',
        causales: causales.map((codigo) => ({
          codigo: codigo as never,
          ...(codigo === 'OTROS' ? { detalleOtros: otros } : {}),
        })),
        ...(bienTecnologicoId ? { bienTecnologicoId: Number(bienTecnologicoId) } : {}),
        ...(manual ? { identificacionManual: manual } : {}),
        ...(caracteristicas ? { caracteristicasManual: caracteristicas } : {}),
        ...(diagnostico ? { diagnostico } : {}),
        ...(observaciones ? { observaciones } : {}),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['fichas-baja', fichaPedidoId] }),
  });
  const pdf = useMutation({
    mutationFn: (id: number) => fichasBajaApi.pdf(id),
  });
  const firmaSimulada = useMutation({
    mutationFn: (id: number) => fichasBajaApi.firmaSimulada(id),
    onSuccess: (result, id) => {
      const versionUrl = `/api/v1/fichas-baja/${id}/versiones/${result.versionId}/archivo`;
      setPdfPreviewUrl(versionUrl);
      const previewWindow = window.open('', '_blank');
      previewWindow?.location.assign(versionUrl);
    },
  });
  const generarPdf = (id: number) => {
    pdf.mutate(id, {
      onSuccess: (result) => {
        const versionUrl = `/api/v1/fichas-baja/${id}/versiones/${result.versionId}/archivo`;
        setPdfPreviewUrl(versionUrl);
        const previewWindow = window.open('', '_blank');
        previewWindow?.location.assign(versionUrl);
      },
    });
  };
  if (!can('soporte.fichas.baja.consultar')) return null;
  return (
    <Stack spacing={1.5} sx={{ pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
      <Typography variant="subtitle1">Fichas de Baja</Typography>
      {estado !== 'ATENDIDO' && can('soporte.fichas.pedido.definir.requisito.fb') && (
        <Stack direction="row" spacing={1}>
          <Button onClick={() => requisito.mutate(true)}>Sí requiere FB</Button>
          <Button onClick={() => requisito.mutate(false)}>No requiere FB</Button>
        </Stack>
      )}
      {estado === 'EN_PROCESO' && can('soporte.fichas.baja.crear') && (
        <>
          <TextField
            required
            type="date"
            label="Fecha de evaluación"
            value={fechaEvaluacion}
            onChange={(e) => setFechaEvaluacion(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="ID del bien inventariado"
            type="number"
            value={bienTecnologicoId}
            onChange={(e) => setBienTecnologicoId(e.target.value)}
            helperText="Al indicar un bien, sus datos técnicos se obtienen automáticamente de Inventario."
          />
          <TextField
            label="Identificación manual (solo si no está inventariado)"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
          />
          <TextField
            label="Características o detalle técnico adicional"
            multiline
            minRows={2}
            value={caracteristicas}
            onChange={(e) => setCaracteristicas(e.target.value)}
          />
          <TextField
            label="Diagnóstico técnico"
            multiline
            minRows={2}
            value={diagnostico}
            onChange={(e) => setDiagnostico(e.target.value)}
          />
          <TextField
            label="Fundamentación"
            multiline
            minRows={3}
            value={justificacion}
            onChange={(e) => setJustificacion(e.target.value)}
          />
          <TextField
            select
            required
            label="Recomendación"
            value={recomendacion}
            onChange={(e) => setRecomendacion(e.target.value)}
          >
            <MenuItem value="DAR_DE_BAJA">Dar de baja</MenuItem>
            <MenuItem value="RECUPERAR">Recuperar</MenuItem>
            <MenuItem value="REASIGNAR">Reasignar</MenuItem>
          </TextField>
          <Typography variant="subtitle2">Causales de baja</Typography>
          <FormGroup>
            {[
              ['EXCEDENCIA', 'Estado de excedencia'],
              ['OBSOLESCENCIA_TECNICA', 'Obsolescencia técnica'],
              ['REPARACION_ONEROSA', 'Mantenimiento o reparación onerosa'],
              ['SINIESTRO_DESTRUCCION', 'Siniestro o destrucción'],
              ['REPOSICION', 'Reposición'],
              ['CHATARRA', 'Estado de chatarra'],
              ['RAEE', 'Residuos de aparatos eléctricos y electrónicos (RAEE)'],
              ['OTROS', 'Otros'],
            ].map((causal) => {
              const codigo = causal[0] ?? '';
              const etiqueta = causal[1] ?? '';
              return (
                <FormControlLabel
                  key={codigo}
                  label={etiqueta}
                  control={
                    <Checkbox
                      checked={causales.includes(codigo)}
                      onChange={(e) =>
                        setCausales(
                          e.target.checked
                            ? [...causales, codigo]
                            : causales.filter((x) => x !== codigo),
                        )
                      }
                    />
                  }
                />
              );
            })}
          </FormGroup>
          {causales.includes('OTROS') && (
            <TextField
              required
              label="Describa otros"
              value={otros}
              onChange={(e) => setOtros(e.target.value)}
            />
          )}
          <TextField
            label="Observaciones"
            multiline
            minRows={2}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
          />
          <Button
            variant="outlined"
            disabled={
              (!manual && !bienTecnologicoId) ||
              !recomendacion ||
              !causales.length ||
              (causales.includes('OTROS') && !otros) ||
              crear.isPending
            }
            onClick={() => crear.mutate()}
          >
            Crear Ficha de Baja
          </Button>
        </>
      )}
      {crear.isError && (
        <Alert severity="error">La FP debe requerir FB para crear el borrador.</Alert>
      )}
      {pdf.isError && (
        <Alert severity="error">
          {pdf.error instanceof Error
            ? pdf.error.message
            : 'No se pudo generar el PDF provisional de la Ficha de Baja.'}
        </Alert>
      )}
      {(list.data ?? []).map((x) => (
        <Stack direction="row" key={x.fichaBajaId}>
          <Typography sx={{ flex: 1 }}>
            FB {x.fichaBajaId} · {x.identificacionManual}
          </Typography>
          {can('soporte.fichas.baja.generar.pdf') && (
            <Button disabled={pdf.isPending} onClick={() => generarPdf(x.fichaBajaId)}>
              {pdf.isPending ? 'Generando PDF...' : 'PDF provisional'}
            </Button>
          )}
          {import.meta.env.DEV && can('soporte.fichas.baja.generar.pdf') && (
            <Button
              disabled={firmaSimulada.isPending}
              onClick={() => firmaSimulada.mutate(x.fichaBajaId)}
            >
              Firma de prueba
            </Button>
          )}
        </Stack>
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
