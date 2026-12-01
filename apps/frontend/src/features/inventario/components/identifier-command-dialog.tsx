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
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { nowInLimaLocal } from '../../../shared/dates/institutional-time';
import { inventarioApi } from '../api/inventario-api';
import { inventarioKeys } from '../api/inventario-query-keys';
import {
  identifierCommandSchema,
  type IdentifierCommandValues,
} from '../schemas/identifier-command.schema';

export type IdentifierCommandKind = 'abrir' | 'cerrar' | 'reemplazar';

const localDateTimeDefault = () => nowInLimaLocal();

export function IdentifierCommandDialog({
  open,
  kind,
  pending = false,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  kind: IdentifierCommandKind;
  pending?: boolean;
  error?: string | undefined;
  onClose: () => void;
  onSubmit: (values: IdentifierCommandValues) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const fullscreen = useMediaQuery(theme.breakpoints.down('sm'));
  const types = useQuery({
    queryKey: inventarioKeys.tiposIdentificador,
    queryFn: ({ signal }) => inventarioApi.tiposIdentificador(signal),
    enabled: open && kind === 'abrir',
  });
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<IdentifierCommandValues>({
    resolver: zodResolver(identifierCommandSchema),
    defaultValues: { tipoId: null, valor: '', fecha: localDateTimeDefault(), periodoAnual: undefined },
  });

  useEffect(() => {
    if (open) reset({ tipoId: null, valor: '', fecha: localDateTimeDefault(), periodoAnual: undefined });
  }, [kind, open, reset]);

  const submit = (values: IdentifierCommandValues) => {
    if (kind === 'abrir' && !values.tipoId) {
      setError('tipoId', { message: 'Seleccione un tipo de identificador.' });
      return;
    }
    if (kind !== 'cerrar' && !values.valor.trim()) {
      setError('valor', { message: 'Ingrese el valor del identificador.' });
      return;
    }
    onSubmit(values);
  };
  const tipoId = useWatch({ control, name: 'tipoId' });
  const tipoSeleccionado = types.data?.find((item) => item.tipoIdentificadorBienId === tipoId);

  const title =
    kind === 'abrir'
      ? 'Agregar identificador'
      : kind === 'cerrar'
        ? 'Cerrar identificador'
        : 'Reemplazar identificador';
  const description =
    kind === 'cerrar'
      ? 'Cerrará la vigencia del identificador; el registro histórico no se eliminará.'
      : kind === 'reemplazar'
        ? 'Cerrará el identificador vigente y abrirá el nuevo valor en una sola operación.'
        : 'Abrirá un identificador vigente para este Bien.';

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      fullScreen={fullscreen}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>{title}</DialogTitle>
      <form onSubmit={(event) => void handleSubmit(submit)(event)}>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <DialogContentText>{description}</DialogContentText>
            {error && <Alert severity="error">{error}</Alert>}
            {kind === 'abrir' && (
              <Controller
                name="tipoId"
                control={control}
                render={({ field }) => (
                  <TextField
                    select
                    label="Tipo de identificador"
                    required
                    value={field.value ?? ''}
                    error={Boolean(errors.tipoId)}
                    helperText={errors.tipoId?.message}
                    onChange={(event) => field.onChange(Number(event.target.value))}
                  >
                    {(types.data ?? [])
                      .filter((item) => item.estado === 'ACTIVO')
                      .map((item) => (
                        <MenuItem
                          key={item.tipoIdentificadorBienId}
                          value={item.tipoIdentificadorBienId}
                        >
                          {item.nombre} · {item.alcanceUnicidad}
                        </MenuItem>
                      ))}
                  </TextField>
                )}
              />
            )}
            {kind !== 'cerrar' && (
              <Controller
                name="valor"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Nuevo valor"
                    required
                    error={Boolean(errors.valor)}
                    helperText={errors.valor?.message}
                  />
                )}
              />
            )}
            {kind === 'abrir' && tipoSeleccionado?.alcanceUnicidad === 'ANUAL' && (
              <Controller
                name="periodoAnual"
                control={control}
                render={({ field }) => (
                  <TextField
                    label="Año del código"
                    type="number"
                    value={field.value ?? new Date().getFullYear()}
                    onChange={(event) => field.onChange(Number(event.target.value))}
                    helperText="Se conserva en el historial y permite renovar el mismo código en otro año."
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
                  label={kind === 'cerrar' ? 'Fecha de cierre' : 'Fecha efectiva'}
                  required
                  error={Boolean(errors.fecha)}
                  helperText={errors.fecha?.message}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending || types.isError}>
            {kind === 'abrir' ? 'Agregar' : kind === 'cerrar' ? 'Cerrar vigencia' : 'Reemplazar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
