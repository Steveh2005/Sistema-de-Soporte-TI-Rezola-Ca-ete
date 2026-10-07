import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { RemoteOrganizationSelector } from '../../organizacion/components/remote-organization-selector';
import {
  actualizarUnidadFormSchema,
  type ActualizarUnidadFormValues,
} from '../schemas/support-forms.schema';
import type { ActualizarUnidadSolicitudInput } from '../types/soporte';

export function UpdateUnitDialog({
  open,
  currentUnitId,
  version,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  currentUnitId: number;
  version: string;
  pending: boolean;
  error?: string | undefined;
  onClose: () => void;
  onSubmit: (input: ActualizarUnidadSolicitudInput) => void;
}) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ActualizarUnidadFormValues>({
    resolver: zodResolver(actualizarUnidadFormSchema),
    defaultValues: { unidadSolicitanteId: currentUnitId },
  });

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Actualizar Unidad solicitante</DialogTitle>
      <form
        noValidate
        onSubmit={(event) =>
          void handleSubmit((values) =>
            onSubmit({ version, unidadSolicitanteId: values.unidadSolicitanteId }),
          )(event)
        }
      >
        <DialogContent sx={{ pt: 1 }}>
          {error ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          ) : null}
          <Alert severity="warning" sx={{ mb: 2 }}>
            Cambiar la Unidad recalculará las prioridades de las Incidencias no terminales.
          </Alert>
          <Controller
            name="unidadSolicitanteId"
            control={control}
            render={({ field }) => (
              <RemoteOrganizationSelector
                kind="unidad"
                label="Nueva Unidad solicitante"
                value={field.value || null}
                required
                disabled={pending}
                error={Boolean(errors.unidadSolicitanteId)}
                helperText={errors.unidadSolicitanteId?.message}
                onChange={(value) => field.onChange(value ?? 0)}
              />
            )}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            Actualizar Unidad
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
