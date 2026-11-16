import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  camposBienPreview,
  causasPreview,
  etiquetasPreview,
  type EvaluacionPreviewValues,
} from './evaluacion-preview.schema';

export function JefeEvaluacionPreview({
  documento,
}: {
  documento: EvaluacionPreviewValues;
}): React.JSX.Element {
  const [abierta, setAbierta] = useState(false);
  const [observacion, setObservacion] = useState('');
  const [registrada, setRegistrada] = useState('');
  const [error, setError] = useState(false);
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h2">
        Bandeja del Jefe UEI
      </Typography>
      <Alert severity="info">
        Vista de revisión local de la ficha del ingeniero. No representa un envío entre cuentas ni
        una firma realizada.
      </Alert>
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
            <Chip label="Evaluación técnica" />
            <Chip variant="outlined" label="Sin firmas · Prueba" />
          </Stack>
          <Typography variant="h6">
            {documento.datosBien.descripcion || 'Bien sin descripción'}
          </Typography>
          <Typography>Dependencia: {documento.datosBien.dependencia || '—'}</Typography>
          <Typography>
            Documento de origen: {documento.numeroDocumentoOrigen || '—'} · Expediente:{' '}
            {documento.numeroExpediente || '—'}
          </Typography>
          <Typography>
            Incidencia: {documento.incidencia} · Fecha de la ficha: {documento.fechaFicha || '—'}
          </Typography>
          <Typography>
            Recomendación del especialista: {etiquetasPreview[documento.recomendacion]}
          </Typography>
          <Button variant="contained" onClick={() => setAbierta(!abierta)}>
            {abierta ? 'Cerrar detalle de la ficha' : 'Revisar ficha del ingeniero'}
          </Button>
        </Stack>
      </Paper>
      {abierta && (
        <>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={2}>
              <Typography variant="h6" component="h3">
                Ficha recibida · Solo lectura
              </Typography>
              <Box
                component="dl"
                sx={{
                  m: 0,
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                {camposBienPreview.map(([key, label]) => (
                  <Box key={key}>
                    <Typography component="dt" variant="caption" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                      {documento.datosBien[key] || '—'}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Divider />
              <Typography>Condición: {etiquetasPreview[documento.condicion]}</Typography>
              <Typography>Estado técnico: {etiquetasPreview[documento.estadoTecnico]}</Typography>
              <Typography variant="subtitle1">Fundamentación del especialista</Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {documento.fundamentacion}
              </Typography>
              <Typography>Recomendación: {etiquetasPreview[documento.recomendacion]}</Typography>
              <Typography variant="subtitle1">Causales seleccionadas</Typography>
              <Box component="ul">
                {causasPreview
                  .filter(([code]) => documento.causas.includes(code))
                  .map(([code, label]) => (
                    <li key={code}>
                      {label}
                      {code === 'OTROS' ? `: ${documento.otros}` : ''}
                    </li>
                  ))}
              </Box>
              {documento.observaciones && (
                <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  Observaciones del especialista: {documento.observaciones}
                </Typography>
              )}
            </Stack>
          </Paper>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={2}>
              <Typography variant="h6" component="h3">
                Revisión del Jefe UEI
              </Typography>
              <TextField
                label="Observación del jefe"
                multiline
                minRows={3}
                fullWidth
                value={observacion}
                onChange={(event) => {
                  setObservacion(event.target.value);
                  setError(false);
                }}
                error={error}
                helperText={
                  error
                    ? 'Escriba el motivo de la observación.'
                    : 'La observación no modifica la ficha elaborada por el ingeniero.'
                }
              />
              <Button
                variant="outlined"
                onClick={() => {
                  if (!observacion.trim()) {
                    setError(true);
                    return;
                  }
                  setRegistrada(observacion.trim());
                }}
              >
                Registrar observación de prueba
              </Button>
              {registrada && (
                <Alert
                  severity="success"
                  role="status"
                  sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                  Observación conservada en esta vista, sin envío al ingeniero: {registrada}
                </Alert>
              )}
              <Divider />
              <Typography variant="subtitle1">Participación en la firma</Typography>
              <Typography>Especialista → Jefe UEI → Jefe de Control Patrimonial</Typography>
              <Button variant="contained" disabled>
                Firmar como Jefe UEI · No disponible
              </Button>
              <Typography variant="body2" color="text.secondary">
                La firma requiere versión en firma, paso habilitado y designación vigente. Esta
                prueba no confirma firmas ni altera la situación patrimonial.
              </Typography>
            </Stack>
          </Paper>
        </>
      )}
    </Stack>
  );
}
