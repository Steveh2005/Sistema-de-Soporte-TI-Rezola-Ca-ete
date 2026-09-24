import { VisibilityOutlined } from '@mui/icons-material';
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
        sx={{ display: { xs: 'none', md: 'block' } }}
      >
        <Table aria-label="Bienes tecnológicos">
          <TableHead>
            <TableRow>
              <TableCell>Descripción</TableCell>
              <TableCell>Tipo / marca / modelo</TableCell>
              <TableCell>Condición</TableCell>
              <TableCell>Estado técnico</TableCell>
              <TableCell>Patrimonio</TableCell>
              <TableCell>Validación</TableCell>
              <TableCell align="right">Acciones</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.bienId} hover>
                <TableCell sx={{ maxWidth: 260 }}>
                  <Typography sx={{ fontWeight: 700 }}>{item.descripcionInstitucional}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{item.tipoNombre}</Typography>
                  <Secondary>{item.marcaNombre ?? '—'}</Secondary>
                  <Secondary>{item.modeloDenominacion ?? '—'}</Secondary>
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
          <Card key={item.bienId} variant="outlined">
            <CardContent>
              <Typography sx={{ fontWeight: 700 }}>{item.descripcionInstitucional}</Typography>
              <Secondary>{item.tipoNombre}</Secondary>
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
