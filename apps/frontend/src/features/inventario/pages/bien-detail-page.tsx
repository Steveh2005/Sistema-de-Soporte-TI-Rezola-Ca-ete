import { ArrowBack } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { inventarioApi } from '../api/inventario-api';
import { inventarioKeys } from '../api/inventario-query-keys';
import { EmptyState, ErrorState, LoadingState } from '../components/page-state';
import { StatusChip } from '../components/status-chip';
import { useInventoryPermissions } from '../hooks/use-inventory-permissions';
import type {
  CaracteristicaValor,
  ConfiguracionCaracteristica,
  IdentificadorBien,
} from '../types/inventario';

function DetailField({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}): React.JSX.Element {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Box sx={{ mt: 0.5 }}>{value || <Typography>—</Typography>}</Box>
    </Box>
  );
}

function formatInstant(value: unknown): string {
  if (typeof value !== 'string') return '—';
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatCharacteristic(
  value: CaracteristicaValor,
  configuration?: ConfiguracionCaracteristica,
): string {
  if (configuration?.tipoValor === 'BOOLEANO') return value.valor === true ? 'Sí' : 'No';
  if (configuration?.tipoValor === 'OPCION') {
    const option = configuration.opciones.find((item) => item.opcionId === Number(value.valor));
    return option?.nombre ?? String(value.valor);
  }
  return String(value.valor);
}

function Characteristics({
  values,
  configuration,
}: {
  values: CaracteristicaValor[];
  configuration: ConfiguracionCaracteristica[];
}): React.JSX.Element {
  if (!values.length) return <EmptyState message="El Bien no tiene características registradas." />;
  const byId = new Map(configuration.map((item) => [item.caracteristicaId, item]));
  return (
    <Stack spacing={1.5}>
      {values.map((value) => {
        const config = byId.get(value.caracteristicaId);
        const unit = config?.unidadMedidaNombre ?? config?.unidadMedidaCodigo;
        return (
          <Card key={value.valorId} variant="outlined">
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                sx={{ gap: 1, justifyContent: 'space-between' }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700 }}>
                    {config?.nombre ?? `Característica ${value.caracteristicaId}`}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {config?.tipoValor ?? 'Tipo no disponible'}
                    {unit ? ` · ${unit}` : ''}
                  </Typography>
                </Box>
                <Typography>{formatCharacteristic(value, config)}</Typography>
              </Stack>
            </CardContent>
          </Card>
        );
      })}
    </Stack>
  );
}

function IdentifierGroup({
  title,
  items,
  empty,
}: {
  title: string;
  items: IdentificadorBien[];
  empty: string;
}): React.JSX.Element {
  return (
    <Stack spacing={1.5}>
      <Typography variant="h6">{title}</Typography>
      {!items.length ? (
        <EmptyState message={empty} />
      ) : (
        items.map((item) => (
          <Card key={item.identificadorId} variant="outlined">
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                sx={{ gap: 2, justifyContent: 'space-between' }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700 }}>{item.tipoNombre}</Typography>
                  <Typography>{item.valor}</Typography>
                </Box>
                <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  <Chip size="small" variant="outlined" label={item.alcanceUnicidad} />
                  <StatusChip value={item.tipoEstado} />
                </Stack>
              </Stack>
              <Divider sx={{ my: 1.5 }} />
              <Typography variant="body2" color="text.secondary">
                Desde: {formatInstant(item.vigenteDesde)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Hasta: {formatInstant(item.vigenteHasta)}
              </Typography>
            </CardContent>
          </Card>
        ))
      )}
    </Stack>
  );
}

export default function BienDetailPage(): React.JSX.Element {
  const navigate = useNavigate();
  const { bienId: routeBienId } = useParams();
  const bienId = Number(routeBienId);
  const validId = Number.isInteger(bienId) && bienId > 0;
  const [tab, setTab] = useState(0);
  const permissions = useInventoryPermissions();

  const bien = useQuery({
    queryKey: inventarioKeys.bien(validId ? bienId : 0),
    queryFn: ({ signal }) => inventarioApi.bien(bienId, signal),
    enabled: permissions.bienesConsultar && validId,
  });

  const configuration = useQuery({
    queryKey: inventarioKeys.caracteristicas(bien.data?.tipoId ?? 0),
    queryFn: ({ signal }) => inventarioApi.caracteristicas(bien.data!.tipoId, signal),
    enabled: permissions.bienesConsultar && Boolean(bien.data),
  });

  const identifiers = useQuery({
    queryKey: inventarioKeys.identificadores(validId ? bienId : 0),
    queryFn: ({ signal }) => inventarioApi.identificadores(bienId, signal),
    enabled: permissions.identificadoresConsultar && validId && tab === 2,
  });

  if (!permissions.bienesConsultar) {
    return <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Bienes.')} />;
  }
  if (!validId) return <ErrorState error={new ApiError(404, 'El Bien no existe.')} />;
  if (bien.isLoading) return <LoadingState />;
  if (bien.isError) return <ErrorState error={bien.error} onRetry={() => void bien.refetch()} />;
  if (!bien.data) return <ErrorState error={new ApiError(404, 'El Bien no existe.')} />;

  const currentIdentifiers = (identifiers.data ?? []).filter((item) => item.vigenteHasta === null);
  const historicalIdentifiers = (identifiers.data ?? []).filter(
    (item) => item.vigenteHasta !== null,
  );

  return (
    <Stack spacing={3}>
      <Box>
        <Button startIcon={<ArrowBack />} onClick={() => void navigate('/inventario/bienes')}>
          Volver al listado
        </Button>
        <Typography variant="h4" sx={{ mt: 1 }}>
          {bien.data.descripcionInstitucional}
        </Typography>
        <Typography color="text.secondary">
          {bien.data.tipoNombre}
          {bien.data.marcaNombre ? ` · ${bien.data.marcaNombre}` : ''}
          {bien.data.modeloDenominacion ? ` · ${bien.data.modeloDenominacion}` : ''}
        </Typography>
      </Box>

      <Tabs
        value={tab}
        onChange={(_, value: number) => setTab(value)}
        variant="scrollable"
        allowScrollButtonsMobile
        aria-label="Detalle del Bien tecnológico"
      >
        <Tab label="Resumen" />
        <Tab label="Características" />
        <Tab label="Identificadores" />
      </Tabs>

      {tab === 0 ? (
        <Card variant="outlined">
          <CardContent>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 3,
              }}
            >
              <DetailField
                label="Descripción"
                value={<Typography>{bien.data.descripcionInstitucional}</Typography>}
              />
              <DetailField label="Tipo" value={<Typography>{bien.data.tipoNombre}</Typography>} />
              <DetailField
                label="Marca"
                value={<Typography>{bien.data.marcaNombre ?? '—'}</Typography>}
              />
              <DetailField
                label="Modelo"
                value={<Typography>{bien.data.modeloDenominacion ?? '—'}</Typography>}
              />
              <DetailField
                label="Color"
                value={<Typography>{bien.data.color ?? '—'}</Typography>}
              />
              <DetailField
                label="Fecha de adquisición"
                value={<Typography>{bien.data.fechaAdquisicion ?? '—'}</Typography>}
              />
              <DetailField label="Condición" value={<StatusChip value={bien.data.condicion} />} />
              <DetailField
                label="Estado técnico"
                value={<StatusChip value={bien.data.estadoTecnico} />}
              />
              <DetailField
                label="Estado patrimonial"
                value={<StatusChip value={bien.data.estadoPatrimonial} />}
              />
              <DetailField
                label="Estado de validación"
                value={<StatusChip value={bien.data.estadoValidacion} />}
              />
              <DetailField
                label="Observaciones"
                value={<Typography>{bien.data.observaciones ?? '—'}</Typography>}
              />
            </Box>
          </CardContent>
        </Card>
      ) : null}

      {tab === 1 ? (
        configuration.isLoading ? (
          <LoadingState />
        ) : configuration.isError ? (
          <ErrorState error={configuration.error} onRetry={() => void configuration.refetch()} />
        ) : (
          <Characteristics
            values={bien.data.caracteristicas}
            configuration={configuration.data ?? []}
          />
        )
      ) : null}

      {tab === 2 ? (
        !permissions.identificadoresConsultar ? (
          <Alert severity="info">No tienes acceso a los identificadores de este Bien.</Alert>
        ) : identifiers.isLoading ? (
          <LoadingState />
        ) : identifiers.isError ? (
          <ErrorState error={identifiers.error} onRetry={() => void identifiers.refetch()} />
        ) : (
          <Stack spacing={3}>
            <IdentifierGroup
              title="Vigentes"
              items={currentIdentifiers}
              empty="No hay identificadores vigentes."
            />
            <IdentifierGroup
              title="Historial"
              items={historicalIdentifiers}
              empty="No hay identificadores históricos."
            />
          </Stack>
        )
      ) : null}
    </Stack>
  );
}
