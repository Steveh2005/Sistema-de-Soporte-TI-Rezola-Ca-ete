import { Button, Container, Paper, Stack, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { logout } from '../auth/api/auth-api';
import { authQueryKeys } from '../auth/api/auth-query-keys';
import { useCurrentSession } from '../auth/hooks/use-current-session';

export function PanelPage(): React.JSX.Element {
  const session = useCurrentSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: authQueryKeys.current });
      await navigate('/login', { replace: true });
    },
  });

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Paper variant="outlined" sx={{ p: 4 }}>
        <Stack spacing={2}>
          <Typography component="h1" variant="h5">
            Panel
          </Typography>
          <Typography>
            {session.data?.persona.nombres} {session.data?.persona.apellidos}
          </Typography>
          <Typography color="text.secondary">Cuenta: {session.data?.nombreUsuario}</Typography>
          <Button
            variant="outlined"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
          >
            Cerrar sesión
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}
