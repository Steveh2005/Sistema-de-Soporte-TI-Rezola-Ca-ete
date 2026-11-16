import { CheckCircleOutlined, Close, OpenInNew, PictureAsPdf } from '@mui/icons-material';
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
      <DialogContent sx={{ display: 'flex', gap: 0, height: '72vh', p: 0, bgcolor: 'grey.100' }}>
        <Stack
          spacing={1.5}
          sx={{
            width: 280,
            flexShrink: 0,
            bgcolor: 'background.paper',
            borderRight: 1,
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
          <Paper sx={{ mt: 'auto', p: 2, textAlign: 'center', bgcolor: 'success.50' }}>
            <CheckCircleOutlined color="success" />
            <Typography color="success.dark" sx={{ fontWeight: 700 }}>
              Listo para revisión
            </Typography>
            <Typography color="success.dark" variant="caption">
              La firma digital se habilitará con Firma Perú.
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
              background: 'white',
            }}
          />
        )}
      </DialogContent>
      <Stack
        direction="row"
        spacing={1}
        sx={{ borderTop: 1, borderColor: 'divider', justifyContent: 'flex-end', p: 1.5 }}
      >
        {url && (
          <Button
            component="a"
            href={url}
            target="_blank"
            rel="noreferrer"
            startIcon={<OpenInNew />}
          >
            Abrir
          </Button>
        )}
        <Tooltip title="Se habilita al configurar las credenciales y el certificado institucional.">
          <span>
            <Button disabled>Firmar con Firma Perú</Button>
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
