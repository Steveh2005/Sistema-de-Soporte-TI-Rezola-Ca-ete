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
  onRetryPreparation?: (() => void) | undefined;
}

const fieldStyles = {
  '& .MuiInputLabel-root': {
    color: 'rgba(255,255,255,.72)',
    fontSize: '1.02rem',
    fontWeight: 500,
  },
  '& .MuiInputLabel-root.Mui-focused': { color: '#A9DDF4' },
  '& .MuiInputLabel-root.Mui-error': { color: '#FF9CAF' },
  '& .MuiInputBase-root': {
    color: '#fff',
    minHeight: 54,
    backgroundColor: 'transparent',
    '&::before': { borderBottomColor: 'rgba(255,255,255,.62)' },
    '&:hover:not(.Mui-disabled)::before': { borderBottomColor: 'rgba(255,255,255,.9)' },
    '&::after': { borderBottomColor: '#75C7EC' },
    '&.Mui-error::after': { borderBottomColor: '#FF758D' },
  },
  '& .MuiInputBase-input': {
    py: 1.5,
    '&:-webkit-autofill': {
      WebkitTextFillColor: '#fff',
      caretColor: '#fff',
      WebkitBoxShadow: '0 0 0 1000px #0A3046 inset',
      transition: 'background-color 9999s ease-out 0s',
    },
  },
  '& .MuiFormHelperText-root': { mx: 0, color: 'rgba(255,255,255,.68)' },
  '& .MuiFormHelperText-root.Mui-error': { color: '#FF9CAF' },
} as const;

export function LoginForm({
  disabled,
  loading = false,
  error,
  onSubmit,
  onRetryPreparation,
}: LoginFormProps): React.JSX.Element {
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  return (
    <Stack
      component="form"
      spacing={2.5}
      onSubmit={handleSubmit((values) => {
        if (!disabled) onSubmit(values);
      })}
      noValidate
    >
      {error && (
        <Alert
          severity="error"
          action={
            onRetryPreparation ? (
              <Button color="inherit" size="small" onClick={onRetryPreparation}>
                Reintentar
              </Button>
            ) : undefined
          }
          sx={{
            color: '#FFE8EB',
            bgcolor: 'rgba(119,17,34,.72)',
            border: '1px solid rgba(255,141,160,.42)',
            '& .MuiAlert-icon': { color: '#FF9CAF' },
          }}
        >
          {error}
        </Alert>
      )}
      <TextField
        label="Usuario"
        variant="standard"
        autoComplete="username"
        error={Boolean(errors.nombreUsuario)}
        helperText={errors.nombreUsuario?.message}
        sx={fieldStyles}
        {...register('nombreUsuario')}
      />
      <TextField
        label="Contraseña"
        variant="standard"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        error={Boolean(errors.password)}
        helperText={errors.password?.message}
        sx={fieldStyles}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  edge="end"
                  onClick={() => setShowPassword((visible) => !visible)}
                  sx={{
                    color: 'rgba(255,255,255,.72)',
                    '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,.08)' },
                    '&:focus-visible': { outlineColor: '#75C7EC' },
                  }}
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        {...register('password')}
      />
      <Button
        type="submit"
        variant="contained"
        size="large"
        disabled={disabled}
        sx={{
          mt: '12px !important',
          minHeight: 56,
          borderRadius: '10px',
          bgcolor: '#052A5D',
          color: '#fff',
          fontSize: '1rem',
          fontWeight: 700,
          boxShadow: 'none',
          '&:hover': { bgcolor: '#07366F', boxShadow: 'none' },
          '&:active': { bgcolor: '#031F48', transform: 'translateY(1px)' },
          '&:focus-visible': { outline: '3px solid #75C7EC', outlineOffset: 3 },
          '&.Mui-disabled': {
            color: 'rgba(255,255,255,.52)',
            bgcolor: 'rgba(13,54,91,.58)',
          },
        }}
      >
        {loading ? (
          <CircularProgress size={22} color="inherit" aria-label="Preparando acceso" />
        ) : (
          'Iniciar sesión'
        )}
      </Button>
    </Stack>
  );
}
