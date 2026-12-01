import { Chip } from '@mui/material';

const estilos = {
  REGISTRADA: { label: 'REGISTRADA', color: '#475569', background: '#e2e8f0' },
  EN_ATENCION: { label: 'EN ATENCIÓN', color: '#075985', background: '#e0f2fe' },
  EN_ESPERA: { label: 'EN ESPERA', color: '#9a6700', background: '#fff4cc' },
  RESUELTA: { label: 'RESUELTA', color: '#166534', background: '#dcfce7' },
  CERRADA: { label: 'CERRADA', color: '#166534', background: '#bbf7d0' },
  ANULADA: { label: 'ANULADA', color: '#b91c1c', background: '#fee2e2' },
} as const;

export function IncidenceStatusChip({
  estado,
  size = 'small',
}: {
  estado?: string | null;
  size?: 'small' | 'medium';
}) {
  const style = estado ? estilos[estado as keyof typeof estilos] : undefined;
  const label = style?.label ?? estado?.replaceAll('_', ' ') ?? 'SIN ESTADO';
  return (
    <Chip
      size={size}
      label={label}
      sx={
        style
          ? {
              color: style.color,
              backgroundColor: style.background,
              border: `1px solid ${style.color}55`,
              fontWeight: 800,
            }
          : { fontWeight: 800 }
      }
    />
  );
}
