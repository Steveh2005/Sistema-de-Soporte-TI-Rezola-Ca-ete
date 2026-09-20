import { zodResolver } from '@hookform/resolvers/zod';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import {
  Alert,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
} from '@mui/material';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { loginSchema, type LoginFormValues } from '../schemas/login.schema';

interface LoginFormProps {
  disabled: boolean;
  loading?: boolean;
  error: string | null;
  onSubmit: (values: LoginFormValues) => void;
}

export function LoginForm({
  disabled,
  loading = false,
  error,
  onSubmit,
}: LoginFormProps): React.JSX.Element {
  const [showPassword, setShowPassword] = useState(false);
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
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        error={Boolean(errors.password)}
        helperText={errors.password?.message}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  edge="end"
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        {...register('password')}
      />
      <Button type="submit" variant="contained" size="large" disabled={disabled}>
        {loading ? (
          <CircularProgress size={22} color="inherit" aria-label="Preparando acceso" />
        ) : (
          'Iniciar sesión'
        )}
      </Button>
    </Stack>
  );
}
