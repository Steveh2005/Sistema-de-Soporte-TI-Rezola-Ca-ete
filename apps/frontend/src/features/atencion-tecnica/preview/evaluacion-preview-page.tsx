import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { JefeEvaluacionPreview } from './jefe-evaluacion-preview';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  Divider,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  causasPreview,
  condicionesPreview,
  evaluacionVacia,
  camposBienPreview,
  estadosPreview,
  etiquetasPreview,
  evaluacionPreviewSchema,
  recomendacionesPreview,
  type EvaluacionPreviewValues,
} from './evaluacion-preview.schema';

function DatosBien({ datos }: { datos: EvaluacionPreviewValues['datosBien'] }): React.JSX.Element {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' },
        gap: 2,
      }}
    >
      {camposBienPreview.map(([key, label]) => (
        <Box key={label}>
          <Typography component="dt" variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography component="dd" sx={{ m: 0 }}>
            {datos[key] || '—'}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export default function EvaluacionPreviewPage(): React.JSX.Element {
  const [vista, setVista] = useState<'formulario' | 'documento' | 'jefe'>('formulario');
  const [documento, setDocumento] = useState<EvaluacionPreviewValues | null>(null);
  const [guardado, setGuardado] = useState(false);
  const {
    register,
    control,
    setValue,
    getValues,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<EvaluacionPreviewValues>({
    resolver: zodResolver(evaluacionPreviewSchema),
    defaultValues: evaluacionVacia,
  });
  const causas = useWatch({ control, name: 'causas' });
  const recomendacion = useWatch({ control, name: 'recomendacion' });
  const condicion = useWatch({ control, name: 'condicion' });
  const estadoTecnico = useWatch({ control, name: 'estadoTecnico' });
  const mostrarDocumento = handleSubmit((values) => {
    setDocumento(structuredClone(values));
    setVista('documento');
  });
  const estiloSeccion = { p: { xs: 2, sm: 3 }, borderRadius: 2 };
  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', py: 3 }}>
      <Container maxWidth="lg">
        <Stack spacing={2.5}>
          <Box>
            <Typography color="primary" variant="overline">
              Hospital Regional de Cañete – Rezola
            </Typography>
            <Typography variant="h4" component="h1">
              Ficha técnica individualizada del bien · Para baja
            </Typography>
            <Typography color="text.secondary">
              {vista === 'jefe'
                ? 'Jefe de la UEI · Revisión de ficha técnica'
                : 'Ingeniero / Especialista · Elaboración de ficha técnica'}
            </Typography>
          </Box>
          <Alert severity="info">
            Vista de prueba para completar manualmente. No guarda en el servidor, no confirma una
            evaluación y no firma documentos.
          </Alert>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              variant={vista === 'formulario' ? 'contained' : 'outlined'}
              onClick={() => setVista('formulario')}
            >
              Formulario
            </Button>
            <Button
              variant={vista === 'documento' ? 'contained' : 'outlined'}
              onClick={() => void mostrarDocumento()}
            >
              Validar y ver documento
            </Button>
            <Chip label="Evaluación técnica para recomendación de baja" variant="outlined" />
            <Button
              variant={vista === 'jefe' ? 'contained' : 'outlined'}
              onClick={() => {
                if (vista === 'documento' && documento) {
                  setVista('jefe');
                  return;
                }
                void handleSubmit((values) => {
                  setDocumento(structuredClone(values));
                  setVista('jefe');
                })();
              }}
            >
              Ver como Jefe UEI · Prueba
            </Button>
          </Stack>
          {vista === 'jefe' && documento ? (
            <JefeEvaluacionPreview documento={documento} />
          ) : vista === 'formulario' ? (
            <Box
              component="form"
              noValidate
              onSubmit={(event) => {
                void mostrarDocumento(event);
              }}
              onChange={() => setGuardado(false)}
            >
              <Stack spacing={2.5}>
                <Paper variant="outlined" sx={estiloSeccion}>
                  <Typography component="h2" variant="h6" gutterBottom>
                    Origen y usuario responsable del bien
                  </Typography>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
                    <TextField
                      label="Número de documento de origen"
                      fullWidth
                      {...register('numeroDocumentoOrigen')}
                    />
                    <TextField
                      label="Número de expediente"
                      fullWidth
                      {...register('numeroExpediente')}
                    />
                  </Stack>
                  <TextField
                    label="Incidencia vinculada"
                    fullWidth
                    margin="normal"
                    {...register('incidencia')}
                    error={!!errors.incidencia}
                    helperText={
                      errors.incidencia?.message ??
                      'Ingrese la referencia de la incidencia para esta prueba.'
                    }
                  />
                  <TextField
                    label="Fecha de la ficha"
                    type="date"
                    fullWidth
                    margin="normal"
                    {...register('fechaFicha')}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                </Paper>
                <Paper variant="outlined" sx={estiloSeccion}>
                  <Typography component="h2" variant="h6" gutterBottom>
                    I–II. Tipo del bien y detalle técnico
                  </Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 2,
                    }}
                  >
                    {camposBienPreview.map(([key, label]) => (
                      <TextField
                        key={key}
                        label={label}
                        fullWidth
                        {...register(`datosBien.${key}`)}
                        type={key === 'fechaAdquisicion' ? 'date' : 'text'}
                        slotProps={
                          key === 'fechaAdquisicion' ? { inputLabel: { shrink: true } } : undefined
                        }
                      />
                    ))}
                  </Box>
                </Paper>
                <Paper variant="outlined" sx={estiloSeccion}>
                  <Typography component="h2" variant="h6" gutterBottom>
                    III–IV. Resultado técnico de la evaluación
                  </Typography>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      select
                      label="Condición del bien"
                      fullWidth
                      {...register('condicion')}
                      value={condicion}
                      error={!!errors.condicion}
                      helperText={errors.condicion?.message}
                    >
                      {condicionesPreview.map((value) => (
                        <MenuItem key={value} value={value}>
                          {etiquetasPreview[value]}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      select
                      label="Estado técnico del bien"
                      fullWidth
                      {...register('estadoTecnico')}
                      value={estadoTecnico}
                      error={!!errors.estadoTecnico}
                      helperText={errors.estadoTecnico?.message}
                    >
                      {estadosPreview.map((value) => (
                        <MenuItem key={value} value={value}>
                          {etiquetasPreview[value]}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>
                </Paper>
                <Paper variant="outlined" sx={estiloSeccion}>
                  <Typography component="h2" variant="h6" gutterBottom>
                    V. Fundamentación
                  </Typography>
                  <TextField
                    label="Fundamentación técnica"
                    fullWidth
                    multiline
                    minRows={4}
                    {...register('fundamentacion')}
                    slotProps={{ htmlInput: { spellCheck: true, lang: 'es' } }}
                    error={!!errors.fundamentacion}
                    helperText={
                      errors.fundamentacion?.message ??
                      'Sustente el diagnóstico y las causales seleccionadas.'
                    }
                  />
                </Paper>
                <Paper variant="outlined" sx={estiloSeccion}>
                  <Typography component="h2" variant="h6" gutterBottom>
                    VI. Recomendación
                  </Typography>
                  <TextField
                    select
                    label="Recomendación técnica"
                    fullWidth
                    {...register('recomendacion')}
                    value={recomendacion}
                    error={!!errors.recomendacion}
                    helperText={errors.recomendacion?.message}
                  >
                    {recomendacionesPreview.map((value) => (
                      <MenuItem key={value} value={value}>
                        {etiquetasPreview[value]}
                      </MenuItem>
                    ))}
                  </TextField>
                  <Typography variant="body2" sx={{ mt: 2 }}>
                    {!recomendacion
                      ? 'Seleccione la recomendación técnica.'
                      : recomendacion === 'DAR_DE_BAJA'
                        ? 'La última firma de la evaluación podrá dejar el bien en BAJA_RECOMENDADA. Esto no ejecuta la baja patrimonial oficial.'
                        : 'Una evaluación posterior firmada con Recuperar o Reasignar puede devolver el bien a ACTIVO; no realiza por sí sola una nueva asignación.'}
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={estiloSeccion}>
                  <Typography component="h2" variant="h6" gutterBottom>
                    VII. Causales de baja
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Seleccione una o varias causales.
                  </Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                    {causasPreview.map(([code, label]) => (
                      <FormControlLabel
                        key={code}
                        label={label}
                        control={
                          <Checkbox
                            checked={causas.includes(code)}
                            onChange={(_, checked) => {
                              setValue(
                                'causas',
                                checked
                                  ? [...causas, code]
                                  : causas.filter((causa) => causa !== code),
                                { shouldValidate: true, shouldDirty: true },
                              );
                              setGuardado(false);
                            }}
                          />
                        }
                      />
                    ))}
                  </Box>
                  {errors.causas && (
                    <Alert severity="error" role="alert">
                      {errors.causas.message}
                    </Alert>
                  )}
                  {causas.includes('OTROS') && (
                    <TextField
                      label="Especifique Otros"
                      fullWidth
                      margin="normal"
                      {...register('otros')}
                      error={!!errors.otros}
                      helperText={errors.otros?.message}
                    />
                  )}
                  <TextField
                    label="Observaciones complementarias"
                    fullWidth
                    multiline
                    minRows={2}
                    margin="normal"
                    {...register('observaciones')}
                  />
                </Paper>
                <Paper variant="outlined" sx={estiloSeccion}>
                  <Typography component="h2" variant="h6" gutterBottom>
                    Participantes de firma
                  </Typography>
                  <Stack spacing={1}>
                    <Typography>1. Especialista — confirmador técnico</Typography>
                    <Typography>2. Jefe de la Unidad de Estadística e Informática</Typography>
                    <Typography>3. Jefe del Área de Control Patrimonial</Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                    Personas y autoridad se resolverán con designaciones vigentes. No se incluyen
                    firmas, sellos ni nombres prefijados.
                  </Typography>
                </Paper>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={() => {
                      setDocumento(structuredClone(getValues()));
                      setGuardado(true);
                    }}
                  >
                    Guardar borrador de prueba
                  </Button>
                  <Button type="submit" variant="contained">
                    Validar y ver ficha
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      if (documento) {
                        reset(structuredClone(documento));
                        setGuardado(false);
                      }
                    }}
                    disabled={!documento}
                  >
                    Restaurar última copia
                  </Button>
                </Stack>
                {guardado && (
                  <Alert severity="success" role="status">
                    Copia de prueba conservada solo en esta pantalla. Se pierde al recargar o salir.
                  </Alert>
                )}
                {Object.keys(errors).length > 0 && (
                  <Alert severity="error" role="alert">
                    Revise los campos indicados antes de generar la vista documental.
                  </Alert>
                )}
              </Stack>
            </Box>
          ) : (
            documento && (
              <Paper variant="outlined" sx={estiloSeccion}>
                <Stack spacing={2.5}>
                  <Typography align="center" variant="overline">
                    Vista documental · Sin validez legal
                  </Typography>
                  <Typography component="h2" variant="h6" align="center">
                    FORMATO DE FICHA TÉCNICA INDIVIDUALIZADA DEL BIEN — PARA BAJA
                  </Typography>
                  <Typography>
                    Fecha: {documento.fechaFicha || '—'} · Incidencia: {documento.incidencia}
                  </Typography>
                  <Divider />
                  <Typography>
                    Número de documento de origen: {documento.numeroDocumentoOrigen || '—'}
                  </Typography>
                  <Typography>Número de expediente: {documento.numeroExpediente || '—'}</Typography>
                  <Typography component="h3" variant="subtitle1">
                    Usuario responsable · I. Tipo del bien · II. Detalle técnico
                  </Typography>
                  <DatosBien datos={documento.datosBien} />
                  <Divider />
                  <Typography>III. Condición: {etiquetasPreview[documento.condicion]}</Typography>
                  <Typography>
                    IV. Estado técnico: {etiquetasPreview[documento.estadoTecnico]}
                  </Typography>
                  <Typography component="h3" variant="subtitle1">
                    V. Fundamentación
                  </Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {documento.fundamentacion}
                  </Typography>
                  <Typography>
                    VI. Recomendación: {etiquetasPreview[documento.recomendacion]}
                  </Typography>
                  <Typography component="h3" variant="subtitle1">
                    VII. Causales
                  </Typography>
                  <Box component="ul" sx={{ my: 0 }}>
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
                      Observaciones: {documento.observaciones}
                    </Typography>
                  )}
                  <Divider />
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
                      gap: 3,
                    }}
                  >
                    {['Especialista', 'Jefe de la UEI', 'Jefe del Área de Control Patrimonial'].map(
                      (label) => (
                        <Box key={label} sx={{ pt: 4, textAlign: 'center' }}>
                          <Divider />
                          <Typography sx={{ mt: 1 }}>{label}</Typography>
                          <Typography variant="caption">Sin firma · Vista de prueba</Typography>
                        </Box>
                      ),
                    )}
                  </Box>
                  <Alert severity="info">
                    La confirmación técnica y el flujo real de versiones, PDF y firmas aún no están
                    conectados.
                  </Alert>
                  <Button onClick={() => setVista('formulario')}>Volver a editar</Button>
                </Stack>
              </Paper>
            )
          )}
        </Stack>
      </Container>
    </Box>
  );
}
