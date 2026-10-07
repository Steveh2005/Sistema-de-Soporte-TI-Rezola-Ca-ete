import { zodResolver } from '@hookform/resolvers/zod';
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
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { soporteApi } from '../api/soporte-api';
import { soporteKeys } from '../api/soporte-query-keys';
import {
  incidenciaFormSchema,
  incidenciaInput,
  type IncidenciaFormValues,
} from '../schemas/support-forms.schema';
import type { CrearIncidenciaInput } from '../types/soporte';
import { SupportAssetSelector } from './support-selectors';

const defaults: IncidenciaFormValues = {
  clasificacionIncidenciaId: 0,
  bienTecnologicoId: null,
  referenciaOriginalBien: '',
  problema: '',
  impacto: 'MEDIO',
  severidad: 'MEDIA',
  observaciones: '',
};

export function IncidenceFormDialog({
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
  onSubmit: (input: CrearIncidenciaInput) => void;
}) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<IncidenciaFormValues>({
    resolver: zodResolver(incidenciaFormSchema),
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
    <Dialog open={open} onClose={pending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Agregar Incidencia</DialogTitle>
      <form
        noValidate
        onSubmit={(event) =>
          void handleSubmit((values) => onSubmit(incidenciaInput(values)))(event)
        }
      >
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            {classifications.isError ? (
              <Alert severity="error">No fue posible cargar las clasificaciones.</Alert>
            ) : null}
            <Controller
              name="clasificacionIncidenciaId"
              control={control}
              render={({ field }) => (
                <TextField
                  select
                  label="Clasificación"
                  required
                  value={field.value}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                  error={Boolean(errors.clasificacionIncidenciaId)}
                  helperText={errors.clasificacionIncidenciaId?.message}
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
              name="bienTecnologicoId"
              control={control}
              render={({ field }) => (
                <SupportAssetSelector
                  value={field.value}
                  disabled={pending}
                  error={Boolean(errors.bienTecnologicoId)}
                  helperText={errors.bienTecnologicoId?.message}
                  onChange={field.onChange}
                />
              )}
            />
            <Controller
              name="referenciaOriginalBien"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Referencia original del Bien"
                  error={Boolean(errors.referenciaOriginalBien)}
                  helperText={errors.referenciaOriginalBien?.message}
                />
              )}
            />
            <Controller
              name="problema"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Problema reportado"
                  required
                  multiline
                  minRows={3}
                  error={Boolean(errors.problema)}
                  helperText={errors.problema?.message}
                />
              )}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Controller
                name="impacto"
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
                name="severidad"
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
              name="observaciones"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Observaciones"
                  multiline
                  minRows={2}
                  error={Boolean(errors.observaciones)}
                  helperText={errors.observaciones?.message}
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
            Agregar Incidencia
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
