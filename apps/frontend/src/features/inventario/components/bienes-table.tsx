import { Inventory2Outlined, VisibilityOutlined } from '@mui/icons-material';
import {
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { BienTecnologicoResumen } from '../types/inventario';
import { StatusChip } from './status-chip';

function Secondary({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <Typography variant="body2" color="text.secondary">
      {children || '—'}
    </Typography>
  );
}

export function BienesTable({
  items,
  onView,
}: {
  items: BienTecnologicoResumen[];
  onView: (bienId: number) => void;
}): React.JSX.Element {
  return (
    <>
      <TableContainer
        component={Card}
        variant="outlined"
        sx={{
          display: { xs: 'none', md: 'block' },
          borderRadius: 3,
          overflow: 'hidden',
          borderColor: 'divider',
          boxShadow: '0 8px 28px rgba(13, 54, 82, 0.06)',
        }}
      >
        <Table aria-label="Bienes tecnológicos" size="small" sx={{ tableLayout: 'fixed' }}>
          <TableHead>
            <TableRow
              sx={{
                '& .MuiTableCell-root': {
                  bgcolor: 'rgba(7, 89, 133, 0.055)',
                  color: 'text.secondary',
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '.015em',
                  py: 1.5,
                },
              }}
            >
              <TableCell sx={{ width: '25%' }}>Descripción</TableCell>
              <TableCell sx={{ width: '17%' }}>Tipo / marca / modelo</TableCell>
              <TableCell sx={{ width: '10%' }}>Condición</TableCell>
              <TableCell sx={{ width: '12%' }}>Estado técnico</TableCell>
              <TableCell sx={{ width: '11%' }}>Patrimonio</TableCell>
              <TableCell sx={{ width: '14%' }}>Validación</TableCell>
              <TableCell align="right" sx={{ width: '11%' }}>
                Acciones
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => (
              <TableRow
                key={item.bienId}
                hover
                sx={{
                  '& .MuiTableCell-root': { py: 1.35, borderColor: 'rgba(216, 226, 234, .8)' },
                  '&:last-child .MuiTableCell-root': { borderBottom: 0 },
                }}
              >
                <TableCell>
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                    <Box
                      sx={{
                        display: 'grid',
                        placeItems: 'center',
                        flex: '0 0 auto',
                        width: 34,
                        height: 34,
                        color: 'primary.main',
                        bgcolor: 'rgba(7, 89, 133, .09)',
                        borderRadius: 1.5,
                      }}
                    >
                      <Inventory2Outlined fontSize="small" />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 800,
                          whiteSpace: 'normal',
                          overflowWrap: 'break-word',
                          wordBreak: 'normal',
                        }}
                      >
                        {item.descripcionInstitucional}
                      </Typography>
                      <Secondary>
                        Código patrimonial: {item.codigoPatrimonial ?? 'No consignado'}
                      </Secondary>
                    </Box>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {item.tipoNombre}
                  </Typography>
                  <Secondary>
                    {[item.marcaNombre, item.modeloDenominacion].filter(Boolean).join(' · ') || '—'}
                  </Secondary>
                </TableCell>
                <TableCell>
                  <StatusChip value={item.condicion} />
                </TableCell>
                <TableCell>
                  <StatusChip value={item.estadoTecnico} />
                </TableCell>
                <TableCell>
                  <StatusChip value={item.estadoPatrimonial} />
                </TableCell>
                <TableCell>
                  <StatusChip value={item.estadoValidacion} />
                </TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    startIcon={<VisibilityOutlined />}
                    onClick={() => onView(item.bienId)}
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    Ver detalle
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack spacing={1.5} sx={{ display: { xs: 'flex', md: 'none' } }}>
        {items.map((item) => (
          <Card
            key={item.bienId}
            variant="outlined"
            sx={{ borderRadius: 3, boxShadow: '0 6px 20px rgba(13, 54, 82, 0.05)' }}
          >
            <CardContent>
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                <Box
                  sx={{
                    display: 'grid',
                    placeItems: 'center',
                    flex: '0 0 auto',
                    width: 42,
                    height: 42,
                    color: 'primary.main',
                    bgcolor: 'rgba(7, 89, 133, .09)',
                    borderRadius: 2,
                  }}
                >
                  <Inventory2Outlined />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 800 }}>{item.descripcionInstitucional}</Typography>
                  <Secondary>
                    Código patrimonial: {item.codigoPatrimonial ?? 'No consignado'}
                  </Secondary>
                  <Secondary>{item.tipoNombre}</Secondary>
                </Box>
              </Stack>
              <Secondary>
                {[item.marcaNombre, item.modeloDenominacion].filter(Boolean).join(' · ') || '—'}
              </Secondary>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 2 }}>
                <StatusChip value={item.condicion} />
                <StatusChip value={item.estadoTecnico} />
                <StatusChip value={item.estadoPatrimonial} />
                <StatusChip value={item.estadoValidacion} />
              </Stack>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Button startIcon={<VisibilityOutlined />} onClick={() => onView(item.bienId)}>
                  Ver detalle
                </Button>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Stack>
    </>
  );
}
