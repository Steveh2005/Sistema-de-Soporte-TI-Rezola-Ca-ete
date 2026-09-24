import { Chip } from '@mui/material';

const success = new Set(['OPERATIVO', 'BUENO', 'ACTIVO', 'VALIDADO', 'VIGENTE']);
const warning = new Set(['REGULAR', 'PENDIENTE_VALIDACION', 'BAJA_RECOMENDADA', 'INACTIVO']);
const error = new Set(['INOPERATIVO', 'MALO_POR_REPARAR', 'MALO_PARA_BAJA', 'ANULADO']);

export function StatusChip({ value }: { value: string }): React.JSX.Element {
  const color = success.has(value)
    ? 'success'
    : warning.has(value)
      ? 'warning'
      : error.has(value)
        ? 'error'
        : 'default';
  return <Chip size="small" label={value.replaceAll('_', ' ')} color={color} variant="outlined" />;
}
