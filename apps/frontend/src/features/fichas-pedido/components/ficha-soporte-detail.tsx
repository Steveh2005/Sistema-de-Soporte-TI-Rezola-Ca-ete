import { Alert, Button, Stack, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasSoporteApi } from '../api/fichas-soporte-api';
import { PdfPreviewDialog } from './pdf-preview-dialog';

export function FichaSoporteDetail({ id }: { id: number }) {
  const session = useCurrentSession();
  const queryClient = useQueryClient();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const versionsKey = ['ficha-soporte', id, 'versiones'];
  const detail = useQuery({
    queryKey: ['ficha-soporte', id],
    queryFn: ({ signal }) => fichasSoporteApi.detalle(id, signal),
  });
  const versions = useQuery({
    queryKey: versionsKey,
    queryFn: ({ signal }) => fichasSoporteApi.versiones(id, signal),
  });
  const showPreview = (versionId: number) =>
    setPreviewUrl(fichasSoporteApi.archivoVersion(id, versionId));
  const pdf = useMutation({
    mutationFn: () => fichasSoporteApi.pdf(id),
    onSuccess: (result) => {
      showPreview(result.versionId);
      void queryClient.invalidateQueries({ queryKey: versionsKey });
    },
  });

  if (detail.isError)
    return <Alert severity="error">No se pudo consultar la Ficha de Soporte.</Alert>;
  if (!detail.data) return <Typography>Cargando detalle…</Typography>;
  const canGenerate = session.data?.permisos.includes('soporte.fichas.soporte.generar.pdf');

  return (
    <Stack spacing={2}>
      <Alert severity="warning">BORRADOR DE PRUEBA - NO VÁLIDO COMO DOCUMENTO FIRMADO</Alert>
      <Typography>
        FP: {detail.data.numeroDocumento} · Expediente: {detail.data.numeroExpediente}
      </Typography>
      <Typography>Equipo: {detail.data.referenciaEquipo}</Typography>
      <Typography>Diagnóstico: {detail.data.diagnostico || 'No consignado'}</Typography>
      <Typography>Trabajo realizado: {detail.data.trabajoRealizado || 'No consignado'}</Typography>
      {canGenerate && (
        <Button variant="contained" disabled={pdf.isPending} onClick={() => pdf.mutate()}>
          {pdf.isPending ? 'Generando PDF…' : 'Generar PDF provisional'}
        </Button>
      )}
      {pdf.isError && <Alert severity="error">{pdf.error.message}</Alert>}
      <Typography variant="h6">Versiones generadas</Typography>
      {versions.isPending && <Typography>Cargando versiones…</Typography>}
      {versions.isError && <Alert severity="error">No se pudieron consultar las versiones.</Alert>}
      {versions.data?.length === 0 && <Typography>Aún no hay versiones generadas.</Typography>}
      {versions.data?.map((version) => (
        <Button key={version.versionId} onClick={() => showPreview(version.versionId)}>
          Ver PDF versión {version.numeroVersion}
        </Button>
      ))}
      <PdfPreviewDialog
        open={previewUrl !== null}
        title="Vista previa de Ficha de Soporte"
        url={previewUrl}
        onClose={() => setPreviewUrl(null)}
      />
    </Stack>
  );
}
