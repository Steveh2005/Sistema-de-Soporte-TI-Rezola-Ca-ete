import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { fichasBajaApi } from '../api/fichas-baja-api';
import { PdfPreviewDialog } from '../components/pdf-preview-dialog';
export default function FichasBajaPage() {
  const [fp, setFp] = useState(''),
    [obj, setObj] = useState(''),
    [justificacion, setJustificacion] = useState(''),
    [recomendacion, setRecomendacion] = useState(''),
    [causal, setCausal] = useState(''),
    qc = useQueryClient(),
    id = Number(fp),
    [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['fichas-baja', id],
    queryFn: () => fichasBajaApi.listar(id),
    enabled: id > 0,
  });
  const crear = useMutation({
    mutationFn: () =>
      fichasBajaApi.crear(id, {
        fechaEvaluacion: new Date().toISOString().slice(0, 10),
        identificacionManual: obj,
        justificacionBaja: justificacion,
        recomendacion: recomendacion as 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR',
        causales: [{ codigo: causal as never }],
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['fichas-baja', id] }),
  });
  const pdf = useMutation({
    mutationFn: (fichaBajaId: number) => fichasBajaApi.pdf(fichaBajaId),
  });
  const generarPdf = (fichaBajaId: number) => {
    pdf.mutate(fichaBajaId, {
      onSuccess: (result) => {
        const versionUrl = `/api/v1/fichas-baja/${fichaBajaId}/versiones/${result.versionId}/archivo`;
        setPdfPreviewUrl(versionUrl);
        const previewWindow = window.open('', '_blank');
        previewWindow?.location.assign(versionUrl);
      },
    });
  };
  return (
    <Stack spacing={2}>
      <Typography variant="h4">Fichas de Baja</Typography>
      <Alert severity="warning">BORRADOR DE PRUEBA — no produce baja patrimonial ni firmas.</Alert>
      <TextField label="ID de Ficha de Pedido" value={fp} onChange={(e) => setFp(e.target.value)} />
      {id > 0 && (
        <>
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
            disabled={!obj || !recomendacion || !causal || crear.isPending}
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
          FB {x.fichaBajaId}: {pdf.isPending ? 'generando PDF...' : 'generar PDF provisional'}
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
