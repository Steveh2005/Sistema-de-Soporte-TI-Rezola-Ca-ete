import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { RemoteOrganizationSelector } from '../../organizacion/components/remote-organization-selector';
import { nowInLimaLocal } from '../../../shared/dates/institutional-time';
import {
  inventoryCommandSchema,
  type InventoryCommandValues,
} from '../schemas/inventory-command.schema';
import { RemotePersonSelector } from './remote-person-selector';

export type InventoryCommandKind =
  | 'crear-asignacion'
  | 'cerrar-asignacion'
  | 'reasignar-asignacion'
  | 'regularizar'
  | 'cambiar-ambiente'
  | 'entregar'
  | 'reasignar-moviendo';

const definitions: Record<
  InventoryCommandKind,
  { title: string; description: string; confirm: string }
> = {
  'crear-asignacion': {
    title: 'Registrar asignación formal',
    description: 'Abrirá una nueva responsabilidad formal para el Bien desde la fecha indicada.',
    confirm: 'Registrar asignación',
  },
  'cerrar-asignacion': {
    title: 'Cerrar asignación vigente',
    description: 'Cerrará la responsabilidad formal vigente. El historial permanecerá inmutable.',
    confirm: 'Cerrar asignación',
  },
  'reasignar-asignacion': {
    title: 'Reasignar responsabilidad',
    description:
      'Cerrará la asignación vigente y abrirá otra con la misma fecha efectiva. No registrará un movimiento físico.',
    confirm: 'Reasignar',
  },
  regularizar: {
    title: 'Inicializar ubicación física',
    description:
      'Creará el primer movimiento como REGULARIZACION_INICIAL. No crea una asignación formal.',
    confirm: 'Registrar regularización',
  },
  'cambiar-ambiente': {
    title: 'Cambiar ambiente',
    description:
      'Registrará un movimiento físico a otra ubicación dentro de la misma Unidad, sin cambiar la responsabilidad formal.',
    confirm: 'Registrar cambio',
  },
  entregar: {
    title: 'Entregar Bien',
    description:
      'Creará la primera asignación formal y registrará el movimiento físico de ENTREGA en una sola operación.',
    confirm: 'Registrar entrega',
  },
  'reasignar-moviendo': {
    title: 'Reasignar y mover Bien',
    description:
      'Cerrará la asignación vigente, abrirá la nueva y registrará el movimiento físico de REASIGNACION en una sola operación.',
    confirm: 'Reasignar y mover',
  },
};

const localDateTimeDefault = () => nowInLimaLocal();

export function InventoryCommandDialog({
  open,
  kind,
  pending = false,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  kind: InventoryCommandKind;
  pending?: boolean;
  error?: string | undefined;
  onClose: () => void;
  onSubmit: (values: InventoryCommandValues) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const fullscreen = useMediaQuery(theme.breakpoints.down('sm'));
  const definition = definitions[kind];
  const needsAssignment = [
    'crear-asignacion',
    'reasignar-asignacion',
    'entregar',
    'reasignar-moviendo',
  ].includes(kind);
  const needsUnit = needsAssignment || kind === 'regularizar';
  const needsLocation = [
    'regularizar',
    'cambiar-ambiente',
    'entregar',
    'reasignar-moviendo',
  ].includes(kind);
  const movementAndAssignment = kind === 'entregar' || kind === 'reasignar-moviendo';
  const {
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<InventoryCommandValues>({
    resolver: zodResolver(inventoryCommandSchema),
    defaultValues: {
      modalidad: needsAssignment ? 'UNIDAD_ORGANIZACIONAL' : undefined,
      unidadId: null,
      ubicacionId: null,
      personaId: null,
      fecha: localDateTimeDefault(),
      motivo: '',
      observaciones: '',
      observacionesMovimiento: '',
    },
  });
  const modalidad = useWatch({ control, name: 'modalidad' });
  const unidadId = useWatch({ control, name: 'unidadId' });
  const effectiveAt = useWatch({ control, name: 'fecha' });

  useEffect(() => {
    if (!open) return;
    reset({
      modalidad: needsAssignment ? 'UNIDAD_ORGANIZACIONAL' : undefined,
      unidadId: null,
      ubicacionId: null,
      personaId: null,
      fecha: localDateTimeDefault(),
      motivo: '',
      observaciones: '',
      observacionesMovimiento: '',
    });
  }, [kind, needsAssignment, open, reset]);

  const submit = (values: InventoryCommandValues) => {
    if (needsUnit && !values.unidadId) {
      setError('unidadId', { message: 'Seleccione una Unidad.' });
      return;
    }
    if (needsLocation && !values.ubicacionId) {
      setError('ubicacionId', { message: 'Seleccione una ubicación.' });
      return;
    }
    onSubmit(values);
  };

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      fullScreen={fullscreen}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>{definition.title}</DialogTitle>
      <form onSubmit={(event) => void handleSubmit(submit)(event)}>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <DialogContentText>{definition.description}</DialogContentText>
            {error && <Alert severity="error">{error}</Alert>}
            {needsAssignment && (
              <Controller
                name="modalidad"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    select
                    label="Modalidad"
                    required
                    onChange={(event) => {
                      field.onChange(event);
                      setValue('personaId', null);
                    }}
                  >
                    <MenuItem value="UNIDAD_ORGANIZACIONAL">Unidad organizacional</MenuItem>
                    <MenuItem value="INDIVIDUAL">Individual</MenuItem>
                  </TextField>
                )}
              />
            )}
            {needsUnit && (
              <Controller
                name="unidadId"
                control={control}
                render={({ field }) => (
                  <RemoteOrganizationSelector
                    kind="unidad"
                    label={needsAssignment ? 'Unidad responsable' : 'Unidad destino'}
                    value={field.value}
                    required
                    error={Boolean(errors.unidadId)}
                    helperText={errors.unidadId?.message}
                    onChange={(value) => {
                      field.onChange(value);
                      setValue('personaId', null);
                    }}
                  />
                )}
              />
            )}
            {needsAssignment && modalidad === 'INDIVIDUAL' && (
              <Controller
                name="personaId"
                control={control}
                render={({ field }) => (
                  <RemotePersonSelector
                    value={field.value}
                    unidadId={unidadId}
                    effectiveAt={effectiveAt}
                    error={Boolean(errors.personaId)}
                    helperText={errors.personaId?.message}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
            {needsLocation && (
              <Controller
                name="ubicacionId"
                control={control}
                render={({ field }) => (
                  <RemoteOrganizationSelector
                    kind="ubicacion"
                    label="Ubicación física destino"
                    value={field.value}
                    required
                    error={Boolean(errors.ubicacionId)}
                    helperText={errors.ubicacionId?.message}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
            <Controller
              name="fecha"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  type="datetime-local"
                  label={kind === 'cerrar-asignacion' ? 'Fecha de cierre' : 'Fecha efectiva'}
                  required
                  error={Boolean(errors.fecha)}
                  helperText={errors.fecha?.message}
                  slotProps={{ inputLabel: { shrink: true } }}
                  onChange={(event) => {
                    field.onChange(event);
                    setValue('personaId', null);
                  }}
                />
              )}
            />
            {!['crear-asignacion', 'cerrar-asignacion', 'reasignar-asignacion'].includes(kind) && (
              <Controller
                name="motivo"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="Motivo" multiline minRows={2} />
                )}
              />
            )}
            {kind !== 'cerrar-asignacion' && (
              <Controller
                name="observaciones"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label={movementAndAssignment ? 'Observaciones de asignación' : 'Observaciones'}
                    multiline
                    minRows={2}
                  />
                )}
              />
            )}
            {movementAndAssignment && (
              <Controller
                name="observacionesMovimiento"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Observaciones del movimiento"
                    multiline
                    minRows={2}
                  />
                )}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {definition.confirm}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
