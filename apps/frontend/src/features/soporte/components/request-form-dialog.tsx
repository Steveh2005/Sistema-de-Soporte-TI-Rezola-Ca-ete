import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { RemoteOrganizationSelector } from '../../organizacion/components/remote-organization-selector';
import { soporteApi } from '../api/soporte-api';
import { soporteKeys } from '../api/soporte-query-keys';
import {
  solicitudFormSchema,
  solicitudInput,
  type SolicitudFormValues,
} from '../schemas/support-forms.schema';
import type { CrearSolicitudInput } from '../types/soporte';
import { SupportAssetSelector, SupportPersonSelector } from './support-selectors';

const defaults: SolicitudFormValues = {
  referenciasExternas: '',
  asunto: '',
  descripcion: '',
  unidadSolicitanteId: 0,
  personaSolicitanteId: null,
  remitenteSnapshot: '',
  observaciones: '',
  primeraIncidencia: {
    clasificacionIncidenciaId: 0,
    bienTecnologicoId: null,
    referenciaOriginalBien: '',
    problema: '',
    impacto: 'MEDIO',
    severidad: 'MEDIA',
    observaciones: '',
  },
};

export function RequestFormDialog({
  open,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  pending: boolean;
  error?: string | undefined;
  onClose: () => void;
  onSubmit: (input: CrearSolicitudInput) => void;
}) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SolicitudFormValues>({
    resolver: zodResolver(solicitudFormSchema),
    defaultValues: defaults,
  });
  const classifications = useQuery({
    queryKey: soporteKeys.clasificaciones,
    queryFn: ({ signal }) => soporteApi.clasificaciones(signal),
    enabled: open,
  });
  const activeClassifications = (classifications.data ?? []).filter(
    (classification) => classification.estado === 'ACTIVO',
  );

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      fullWidth
      maxWidth="md"
      fullScreen={fullScreen}
    >
      <DialogTitle>Registrar Solicitud de soporte</DialogTitle>
      <form
        noValidate
        onSubmit={(event) => void handleSubmit((values) => onSubmit(solicitudInput(values)))(event)}
      >
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Alert severity="info">
              La Solicitud y su primera Incidencia se registrarán en una sola operación.
            </Alert>
            {error ? <Alert severity="error">{error}</Alert> : null}
            {classifications.isError ? (
              <Alert severity="error">No fue posible cargar las clasificaciones.</Alert>
            ) : null}
            <Typography variant="h6">Datos de la Solicitud</Typography>
            <Controller
              name="asunto"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Asunto"
                  required
                  error={Boolean(errors.asunto)}
                  helperText={errors.asunto?.message}
                />
              )}
            />
            <Controller
              name="descripcion"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Descripción"
                  required
                  multiline
                  minRows={3}
                  error={Boolean(errors.descripcion)}
                  helperText={errors.descripcion?.message}
                />
              )}
            />
            <Controller
              name="unidadSolicitanteId"
              control={control}
              render={({ field }) => (
                <RemoteOrganizationSelector
                  kind="unidad"
                  label="Unidad solicitante"
                  value={field.value || null}
                  required
                  disabled={pending}
                  error={Boolean(errors.unidadSolicitanteId)}
                  helperText={errors.unidadSolicitanteId?.message}
                  onChange={(value) => field.onChange(value ?? 0)}
                />
              )}
            />
            <Controller
              name="personaSolicitanteId"
              control={control}
              render={({ field }) => (
                <SupportPersonSelector
                  value={field.value}
                  disabled={pending}
                  error={Boolean(errors.personaSolicitanteId)}
                  helperText={errors.personaSolicitanteId?.message}
                  onChange={field.onChange}
                />
              )}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Controller
                name="referenciasExternas"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Referencias externas"
                    error={Boolean(errors.referenciasExternas)}
                    helperText={errors.referenciasExternas?.message}
                  />
                )}
              />
              <Controller
                name="remitenteSnapshot"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Remitente recibido"
                    error={Boolean(errors.remitenteSnapshot)}
                    helperText={errors.remitenteSnapshot?.message}
                  />
                )}
              />
            </Stack>
            <Controller
              name="observaciones"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Observaciones de la Solicitud"
                  multiline
                  minRows={2}
                  error={Boolean(errors.observaciones)}
                  helperText={errors.observaciones?.message}
                />
              )}
            />

            <Divider />
            <Typography variant="h6">Primera Incidencia</Typography>
            <Controller
              name="primeraIncidencia.clasificacionIncidenciaId"
              control={control}
              render={({ field }) => (
                <TextField
                  select
                  label="Clasificación"
                  required
                  value={field.value}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                  error={Boolean(errors.primeraIncidencia?.clasificacionIncidenciaId)}
                  helperText={errors.primeraIncidencia?.clasificacionIncidenciaId?.message}
                >
                  <MenuItem value={0} disabled>
                    Seleccione
                  </MenuItem>
                  {activeClassifications.map((classification) => (
                    <MenuItem
                      key={classification.clasificacionIncidenciaId}
                      value={classification.clasificacionIncidenciaId}
                    >
                      {classification.codigo} · {classification.nombre}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Controller
              name="primeraIncidencia.bienTecnologicoId"
              control={control}
              render={({ field }) => (
                <SupportAssetSelector
                  value={field.value}
                  disabled={pending}
                  error={Boolean(errors.primeraIncidencia?.bienTecnologicoId)}
                  helperText={errors.primeraIncidencia?.bienTecnologicoId?.message}
                  onChange={field.onChange}
                />
              )}
            />
            <Controller
              name="primeraIncidencia.referenciaOriginalBien"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Referencia original del Bien"
                  error={Boolean(errors.primeraIncidencia?.referenciaOriginalBien)}
                  helperText={errors.primeraIncidencia?.referenciaOriginalBien?.message}
                />
              )}
            />
            <Controller
              name="primeraIncidencia.problema"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Problema reportado"
                  required
                  multiline
                  minRows={3}
                  error={Boolean(errors.primeraIncidencia?.problema)}
                  helperText={errors.primeraIncidencia?.problema?.message}
                />
              )}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Controller
                name="primeraIncidencia.impacto"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select fullWidth label="Impacto" required>
                    <MenuItem value="BAJO">Bajo</MenuItem>
                    <MenuItem value="MEDIO">Medio</MenuItem>
                    <MenuItem value="ALTO">Alto</MenuItem>
                  </TextField>
                )}
              />
              <Controller
                name="primeraIncidencia.severidad"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select fullWidth label="Severidad" required>
                    <MenuItem value="BAJA">Baja</MenuItem>
                    <MenuItem value="MEDIA">Media</MenuItem>
                    <MenuItem value="ALTA">Alta</MenuItem>
                  </TextField>
                )}
              />
            </Stack>
            <Controller
              name="primeraIncidencia.observaciones"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Observaciones de la Incidencia"
                  multiline
                  minRows={2}
                  error={Boolean(errors.primeraIncidencia?.observaciones)}
                  helperText={errors.primeraIncidencia?.observaciones?.message}
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending || classifications.isError}>
            Registrar Solicitud
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
