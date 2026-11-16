import { Alert, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { FichaSoporteDetail } from '../components/ficha-soporte-detail';

export default function FichaSoporteDetailPage() {
  const id = Number(useParams().fichaSoporteId);
  if (!Number.isInteger(id) || id <= 0) {
    return <Alert severity="error">Identificador de Ficha de Soporte inválido.</Alert>;
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h4">Ficha de Soporte Técnico #{id}</Typography>
      <FichaSoporteDetail key={id} id={id} />
    </Stack>
  );
}
