import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useState } from 'react';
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
    problema: 'Revisar equipo reportado por el trabajador.',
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
  const [validationError, setValidationError] = useState(false);
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const {
    control,
    getValues,
    reset,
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
  const defaultClassificationId = activeClassifications[0]?.clasificacionIncidenciaId;
  useEffect(() => {
    if (defaultClassificationId) {
      reset({
        ...getValues(),
        primeraIncidencia: {
          ...getValues().primeraIncidencia,
          clasificacionIncidenciaId: defaultClassificationId,
        },
      });
    }
  }, [defaultClassificationId, getValues, reset]);

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      fullWidth
      maxWidth="md"
      fullScreen={fullScreen}
    >
      <DialogTitle>Reportar incidencia</DialogTitle>
      <form
        noValidate
        onSubmit={(event) =>
          void handleSubmit(
            (values) => {
              setValidationError(false);
              onSubmit(solicitudInput(values));
            },
            () => setValidationError(true),
          )(event)
        }
      >
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Alert severity="info">
              Tu reporte se registrará como un ticket y quedará disponible para el personal de
              Informática.
            </Alert>
            {error ? <Alert severity="error">{error}</Alert> : null}
            {validationError ? (
              <Alert severity="error">
                Completa los campos obligatorios o espera a que cargue la configuración de soporte.
              </Alert>
            ) : null}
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
            <Alert severity="info">
              Para reportar el problema solo necesitas asunto, descripción y unidad solicitante.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending || classifications.isError}>
            Enviar ticket
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
