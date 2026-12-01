import { CheckCircleOutlined, Close, PictureAsPdf } from '@mui/icons-material';
import {
  Button,
  Dialog,
  DialogContent,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { useId } from 'react';

export function PdfPreviewDialog({
  open,
  title,
  url,
  onClose,
}: {
  open: boolean;
  title: string;
  url: string | null;
  onClose: () => void;
}): React.JSX.Element {
  const titleId = useId();
  return (
    <Dialog fullWidth maxWidth="xl" open={open} onClose={onClose} aria-labelledby={titleId}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', borderBottom: 1, borderColor: 'divider', px: 2, py: 1.5 }}
      >
        <PictureAsPdf color="primary" />
        <Stack sx={{ ml: 1 }}>
          <Typography id={titleId} sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          <Typography color="text.secondary" variant="caption">
            Documento en preparación
          </Typography>
        </Stack>
        <IconButton aria-label="Cerrar vista previa" onClick={onClose} sx={{ ml: 'auto' }}>
          <Close />
        </IconButton>
      </Stack>
      <DialogContent sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 0, height: { xs: 'calc(100dvh - 132px)', md: '72vh' }, p: 0, bgcolor: 'grey.100', minHeight: 0 }}>
        <Stack
          spacing={1.5}
          sx={{
            width: { xs: '100%', md: 280 },
            flexDirection: { xs: 'row', md: 'column' },
            alignItems: { xs: 'center', md: 'stretch' },
            flexShrink: 0,
            bgcolor: 'background.paper',
            borderRight: { xs: 0, md: 1 },
            borderBottom: { xs: 1, md: 0 },
            borderColor: 'divider',
            p: 2,
          }}
        >
          <Typography color="success.main" sx={{ fontWeight: 700 }} variant="body2">
            ✓ Documento generado
          </Typography>
          <Paper
            variant="outlined"
            sx={{ p: 1.5, bgcolor: 'success.50', borderColor: 'success.light' }}
          >
            <Typography sx={{ fontWeight: 700 }} variant="body2">
              {title.replace('Vista previa de ', '')}
            </Typography>
            <Typography color="text.secondary" variant="caption">
              Vista previa disponible
            </Typography>
          </Paper>
          <Paper sx={{ mt: { xs: 0, md: 'auto' }, p: 2, textAlign: 'center', bgcolor: 'success.50', display: { xs: 'none', sm: 'block' } }}>
            <CheckCircleOutlined color="success" />
            <Typography color="success.dark" sx={{ fontWeight: 700 }}>
              Listo para revisión
            </Typography>
            <Typography color="success.dark" variant="caption">
              Modo de firma simulada. Sin validez legal.
            </Typography>
          </Paper>
        </Stack>
        {url && (
          <iframe
            title={title}
            src={url}
            style={{
              border: 0,
              display: 'block',
              height: '100%',
              width: '100%',
              minHeight: 0,
              flex: 1,
              background: 'white',
            }}
          />
        )}
      </DialogContent>
      <Stack
        direction="row"
        spacing={1}
        sx={{ borderTop: 1, borderColor: 'divider', justifyContent: { xs: 'stretch', sm: 'flex-end' }, flexWrap: 'wrap', p: { xs: 1, sm: 1.5 }, '& .MuiButton-root': { flexGrow: { xs: 1, sm: 0 } } }}
      >
        <Tooltip title="La firma simulada se ejecuta desde la acción 'Firma de prueba' del documento.">
          <span>
            <Button disabled>Firma Perú no configurada</Button>
          </span>
        </Tooltip>
        <Button onClick={onClose}>Cerrar</Button>
        <Button
          onClick={onClose}
          variant="contained"
          color="success"
          startIcon={<CheckCircleOutlined />}
        >
          Listo
        </Button>
      </Stack>
    </Dialog>
  );
}
