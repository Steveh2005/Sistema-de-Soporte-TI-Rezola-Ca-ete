import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useForm } from 'react-hook-form';
import { loginSchema, type LoginFormValues } from '../schemas/login.schema';

interface LoginFormProps {
  disabled: boolean;
  error: string | null;
  onSubmit: (values: LoginFormValues) => void;
}

export function LoginForm({ disabled, error, onSubmit }: LoginFormProps): React.JSX.Element {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  return (
    <Stack component="form" spacing={2} onSubmit={handleSubmit(onSubmit)} noValidate>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Usuario"
        autoComplete="username"
        error={Boolean(errors.nombreUsuario)}
        helperText={errors.nombreUsuario?.message}
        {...register('nombreUsuario')}
      />
      <TextField
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        error={Boolean(errors.password)}
        helperText={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" variant="contained" disabled={disabled}>
        Iniciar sesión
      </Button>
    </Stack>
  );
}
