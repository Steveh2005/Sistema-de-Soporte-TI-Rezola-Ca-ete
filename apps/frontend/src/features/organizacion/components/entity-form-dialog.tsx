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
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Controller, useForm, type FieldValues, type Resolver } from 'react-hook-form';
import type { z } from 'zod';
import { RemoteOrganizationSelector } from './remote-organization-selector';

export function EntityFormDialog({
  open,
  title,
  schema,
  defaults,
  fields,
  error,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  schema: z.ZodType;
  defaults: FieldValues;
  fields: {
    name: string;
    label: string;
    options?: string[];
    disabled?: boolean;
    multiline?: boolean;
    selectorKind?: 'unidad' | 'ubicacion' | 'funcion';
  }[];
  error?: string | undefined;
  pending?: boolean;
  onClose: () => void;
  onSubmit: (value: FieldValues) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const fullscreen = useMediaQuery(theme.breakpoints.down('sm'));
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FieldValues>({
    resolver: zodResolver(schema as never) as Resolver<FieldValues>,
    values: defaults,
  });
  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullscreen} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <form onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {fields.map((field) => (
              <Controller
                key={field.name}
                name={field.name}
                control={control}
                render={({ field: input }) =>
                  field.selectorKind ? (
                    <RemoteOrganizationSelector
                      kind={field.selectorKind}
                      label={field.label}
                      value={input.value ?? null}
                      allowRoot
                      disabled={field.disabled}
                      error={Boolean(errors[field.name])}
                      helperText={errors[field.name]?.message as string | undefined}
                      onChange={input.onChange}
                    />
                  ) : (
                    <TextField
                      {...input}
                      value={input.value ?? ''}
                      select={Boolean(field.options)}
                      disabled={field.disabled}
                      multiline={field.multiline}
                      minRows={field.multiline ? 3 : undefined}
                      label={field.label}
                      error={Boolean(errors[field.name])}
                      helperText={errors[field.name]?.message as string | undefined}
                    >
                      {field.options?.map((option) => (
                        <MenuItem key={option} value={option}>
                          {option || 'Heredada / sin configurar'}
                        </MenuItem>
                      ))}
                    </TextField>
                  )
                }
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={pending}>
            Guardar
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
