import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { authQueryKeys } from '../api/auth-query-keys';
import { changePassword } from '../api/auth-api';

const message = (error: unknown) =>
  error instanceof ApiError ? error.message : 'No fue posible cambiar la contraseña.';

export default function ChangePasswordPage(): React.JSX.Element {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => changePassword(password),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.current });
      navigate('/panel', { replace: true });
    },
  });

  const submit = () => {
    if (password.length < 12) return setValidation('La contraseña debe tener al menos 12 caracteres.');
    if (password.length > 128) return setValidation('La contraseña no puede exceder 128 caracteres.');
    if (password !== confirmation) return setValidation('Las contraseñas no coinciden.');
    setValidation(null);
    mutation.mutate();
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', p: 3 }}>
      <Paper sx={{ width: '100%', maxWidth: 520, p: 4 }}>
        <Stack spacing={2}>
          <Typography variant="h5">Cambiar contraseña</Typography>
          <Typography color="text.secondary">
            Por seguridad, debes cambiar la contraseña temporal antes de continuar.
          </Typography>
          {(validation || mutation.isError) && (
            <Alert severity="error">{validation ?? message(mutation.error)}</Alert>
          )}
          <TextField
            label="Nueva contraseña"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
          />
          <TextField
            label="Confirmar contraseña"
            type="password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="new-password"
          />
          <Button variant="contained" onClick={submit} disabled={mutation.isPending}>
            Guardar nueva contraseña
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
