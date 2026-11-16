import { OpenInNew } from '@mui/icons-material';
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fichasSoporteApi } from '../api/fichas-soporte-api';

export default function FichasSoportePage(): React.JSX.Element {
  const [fichaPedidoId, setFichaPedidoId] = useState('');
  const id = Number(fichaPedidoId);
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ['fichas-soporte', id],
    queryFn: ({ signal }) => fichasSoporteApi.listar(id, signal),
    enabled: id > 0,
  });
  return (
    <Stack spacing={2.5}>
      <div>
        <Typography color="text.secondary" variant="caption">
          Documentos y Firma
        </Typography>
        <Typography variant="h4">Fichas de Soporte</Typography>
        <Typography color="text.secondary">
          Consulta las fichas vinculadas a una Ficha de Pedido.
        </Typography>
      </div>
      <Paper component="form" onSubmit={(event) => event.preventDefault()} sx={{ p: 2 }}>
        <TextField
          fullWidth
          type="number"
          label="ID de Ficha de Pedido"
          value={fichaPedidoId}
          onChange={(event) => setFichaPedidoId(event.target.value)}
          helperText="La Ficha de Soporte se crea desde el detalle de la Ficha de Pedido."
        />
      </Paper>
      {id > 0 && query.isError && (
        <Alert severity="error">No se pudieron consultar las Fichas de Soporte.</Alert>
      )}
      {id > 0 && !query.isLoading && query.data?.length === 0 && (
        <Alert severity="info">No hay Fichas de Soporte para esta Ficha de Pedido.</Alert>
      )}
      {(query.data ?? []).map((item) => (
        <Paper key={item.fichaSoporteTecnicoId} sx={{ p: 2 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <Typography sx={{ fontWeight: 700 }}>
                Ficha de Soporte #{item.fichaSoporteTecnicoId}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                {item.identificacionManual ??
                  `Referencia ${item.bienTecnologicoId ?? item.componenteAccesorioId}`}{' '}
                · {item.estado}
              </Typography>
            </div>
            <Button
              endIcon={<OpenInNew />}
              onClick={() =>
                void navigate(`/documentos-y-firma/fichas-soporte/${item.fichaSoporteTecnicoId}`)
              }
            >
              Ver detalle
            </Button>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}
