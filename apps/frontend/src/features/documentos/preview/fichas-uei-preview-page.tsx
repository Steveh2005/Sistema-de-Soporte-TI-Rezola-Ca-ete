import { useState } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';

const examples = [
  { numero: 'FP-2026-001', expediente: 'EXP-2026-014', unidad: 'Laboratorio', estado: 'Pendiente' },
  { numero: 'FP-2026-002', expediente: 'EXP-2026-021', unidad: 'Emergencia', estado: 'En proceso' },
];
export default function FichasUeiPreviewPage(): React.JSX.Element {
  const [view, setView] = useState<'list' | 'form' | 'detail' | 'support' | 'low'>('list');
  const [selected, setSelected] = useState(examples[0]!);
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', py: 3 }}>
      <Stack spacing={2}>
        <Box>
          <Typography variant="overline" color="primary">
            Documentos y Firma · desarrollo
          </Typography>
          <Typography variant="h4">Fichas UEI · vista previa</Typography>
        </Box>
        <Alert severity="warning">
          PROTOTIPO VISUAL — datos ficticios, sin persistencia, archivos, PDFs, firmas ni efectos
          institucionales.
        </Alert>
        <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
          {[
            ['list', 'Fichas de Pedido'],
            ['form', 'Registrar FP'],
            ['support', 'Ejemplo Ficha de Soporte'],
            ['low', 'Ejemplo Ficha de Baja'],
          ].map(([key, label]) => (
            <Button
              key={key}
              variant={view === key ? 'contained' : 'outlined'}
              onClick={() => setView(key as typeof view)}
            >
              {label}
            </Button>
          ))}
        </Stack>
        {view === 'list' && (
          <Paper sx={{ p: 2 }}>
            <TextField size="small" label="Buscar ficha" sx={{ mb: 2 }} />
            {examples.map((item) => (
              <Box
                key={item.numero}
                sx={{
                  p: 2,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700 }}>
                    {item.numero} · {item.expediente}
                  </Typography>
                  <Typography variant="body2">{item.unidad}</Typography>
                </Box>
                <Stack direction="row" spacing={1}>
                  <Chip label={item.estado} />
                  <Button
                    onClick={() => {
                      setSelected(item);
                      setView('detail');
                    }}
                  >
                    Ver
                  </Button>
                </Stack>
              </Box>
            ))}
          </Paper>
        )}
        {view === 'form' && (
          <Paper component="form" sx={{ p: 3 }}>
            <Stack spacing={2}>
              <Typography variant="h6">Registro de Ficha de Pedido</Typography>
              <TextField label="Número de documento" required />
              <TextField label="Número de expediente" required />
              <TextField
                label="Fecha de emisión"
                type="date"
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField label="Dependencia solicitante" />
              <Button disabled variant="contained">
                Guardar (no disponible en prototipo)
              </Button>
            </Stack>
          </Paper>
        )}
        {view === 'detail' && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6">{selected.numero}</Typography>
            <Typography>Expediente: {selected.expediente}</Typography>
            <Typography>Dependencia: {selected.unidad}</Typography>
            <Alert severity="info" sx={{ mt: 2 }}>
              La evidencia física, visualización de archivo y edición estarán disponibles tras
              aprobar v1.1.
            </Alert>
          </Paper>
        )}
        {(view === 'support' || view === 'low') && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6">
              {view === 'support' ? 'Ficha de Soporte Técnico' : 'Ficha de Baja'} · ejemplo
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              Presentación provisional sin datos reales, PDF ni firma. Su estructura depende de la
              aprobación v1.1 y de los formatos institucionales.
            </Typography>
          </Paper>
        )}
      </Stack>
    </Box>
  );
}
