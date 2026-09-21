import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  useMediaQuery,
  useTheme,
} from '@mui/material';

export function CommandDialog({
  open,
  title,
  description,
  itemName,
  confirmLabel,
  color = 'error',
  error,
  pending,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  itemName?: string | undefined;
  confirmLabel: string;
  color?: 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' | undefined;
  error?: string | undefined;
  pending?: boolean | undefined;
  onClose: () => void;
  onConfirm: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const fullscreen = useMediaQuery(theme.breakpoints.down('sm'));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullscreen}
      aria-labelledby="command-dialog-title"
    >
      <DialogTitle id="command-dialog-title">{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {itemName && (
            <DialogContentText sx={{ fontWeight: 600 }}>
              Elemento afectado: {itemName}
            </DialogContentText>
          )}
          <DialogContentText>{description}</DialogContentText>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={pending} onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="contained" color={color} disabled={pending} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
