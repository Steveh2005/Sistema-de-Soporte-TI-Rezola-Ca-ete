import {
  Add,
  BuildOutlined,
  CheckCircleOutlined,
  Inventory2Outlined,
  ReportProblemOutlined,
  Search,
} from '@mui/icons-material';
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Pagination,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { inventarioApi } from '../api/inventario-api';
import { inventarioKeys } from '../api/inventario-query-keys';
import { BienesTable } from '../components/bienes-table';
import { BienFormDialog } from '../components/bien-form-dialog';
import { EmptyState, ErrorState, LoadingState } from '../components/page-state';
import { useInventoryPermissions } from '../hooks/use-inventory-permissions';

const PAGE_SIZES = [10, 25, 50, 100] as const;

function SummaryCard({
  icon,
  label,
  value,
  color,
  background,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color: string;
  background: string;
}): React.JSX.Element {
  return (
    <Paper
      component="section"
      elevation={0}
      aria-label={label}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        minHeight: 104,
        p: 2,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 3,
        bgcolor: 'background.paper',
        boxShadow: '0 6px 20px rgba(13, 54, 82, 0.045)',
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          display: 'grid',
          placeItems: 'center',
          flex: '0 0 auto',
          width: 48,
          height: 48,
          borderRadius: 2,
          bgcolor: background,
          color,
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography color="text.secondary" variant="body2" sx={{ fontWeight: 700 }}>
          {label}
        </Typography>
        <Typography
          sx={{
            mt: 0.25,
            color: value === '—' ? 'text.secondary' : color,
            fontSize: value === '—' ? 14 : 28,
            fontWeight: 800,
            lineHeight: 1.1,
          }}
        >
          {value}
        </Typography>
        {value === '—' && (
          <Typography color="text.secondary" variant="caption">
            Sin datos disponibles
          </Typography>
        )}
      </Box>
    </Paper>
  );
}

function validPage(value: string | null): number {
  const parsed = Number(value ?? 1);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

function validPageSize(value: string | null): (typeof PAGE_SIZES)[number] {
  const parsed = Number(value ?? 25);
  return PAGE_SIZES.includes(parsed as (typeof PAGE_SIZES)[number])
    ? (parsed as (typeof PAGE_SIZES)[number])
    : 25;
}

export default function BienesPage(): React.JSX.Element {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const page = validPage(params.get('page'));
  const pageSize = validPageSize(params.get('pageSize'));
  const search = params.get('q') ?? '';
  const [draft, setDraft] = useState(search);
  const [creating, setCreating] = useState(false);
  const permissions = useInventoryPermissions();
  const queryClient = useQueryClient();

  const bienes = useQuery({
    queryKey: inventarioKeys.bienes(page, pageSize, search),
    queryFn: ({ signal }) => inventarioApi.bienes(page, pageSize, search || undefined, signal),
    enabled: permissions.bienesConsultar,
  });
  const create = useMutation({
    mutationFn: inventarioApi.crearBien,
    onSuccess: async (created) => {
      setCreating(false);
      await queryClient.invalidateQueries({ queryKey: inventarioKeys.all });
      await navigate(`/inventario/bienes/${created.bienId}`);
    },
  });

  if (!permissions.bienesConsultar) {
    return <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Bienes.')} />;
  }

  const updateParams = (next: { page?: number; pageSize?: number; search?: string }) => {
    const nextSearch = next.search ?? search;
    const nextPageSize = next.pageSize ?? pageSize;
    setParams({
      ...(nextSearch ? { q: nextSearch } : {}),
      page: String(next.page ?? page),
      pageSize: String(nextPageSize),
    });
  };

  return (
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography color="text.secondary" variant="caption" sx={{ fontWeight: 700 }}>
            Inventario&nbsp;&nbsp;/&nbsp;&nbsp;Bienes tecnológicos
          </Typography>
          <Typography variant="h4" sx={{ lineHeight: 1.15 }}>
            Bienes tecnológicos
          </Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            Consulta y administra el inventario tecnológico registrado por la institución.
          </Typography>
        </Box>
        {permissions.bienesCrear && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setCreating(true)}
            sx={{ minHeight: 42, px: 2.25, whiteSpace: 'nowrap' }}
          >
            Registrar Bien
          </Button>
        )}
      </Stack>

      {!bienes.isLoading && !bienes.isError && bienes.data && (
        <Box
          aria-label="Resumen del inventario"
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },
            gap: 1.5,
          }}
        >
          {(() => {
            const items = bienes.data.items;
            const operativos = items.filter((item) => item.condicion === 'OPERATIVO').length;
            const mantenimiento = items.filter((item) => item.condicion === 'INOPERATIVO' && item.estadoTecnico === 'MALO_POR_REPARAR').length;
            const pendientes = items.filter((item) => item.estadoValidacion === 'PENDIENTE_VALIDACION').length;
            return <>
          <SummaryCard
            icon={<Inventory2Outlined />}
            label="Total de bienes"
            value={bienes.data.pagination.totalItems}
            color="#075985"
            background="rgba(7, 89, 133, 0.10)"
          />
          <SummaryCard
            icon={<CheckCircleOutlined />}
            label="Operativos"
            value={operativos}
            color="#2E7D32"
            background="rgba(46, 125, 50, 0.11)"
          />
          <SummaryCard
            icon={<BuildOutlined />}
            label="En mantenimiento"
            value={mantenimiento}
            color="#B42318"
            background="rgba(180, 35, 24, 0.10)"
          />
          <SummaryCard
            icon={<ReportProblemOutlined />}
            label="Pendientes de validación"
            value={pendientes}
            color="#A15C00"
            background="rgba(161, 92, 0, 0.12)"
          />
            </>;
          })()}
        </Box>
      )}

      <Paper
        component="form"
        elevation={0}
        onSubmit={(event) => {
          event.preventDefault();
          updateParams({ page: 1, search: draft.trim() });
        }}
        sx={{
          p: { xs: 1.5, sm: 2 },
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 3,
          bgcolor: 'background.paper',
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          sx={{ gap: 1.25, alignItems: { md: 'center' } }}
        >
          <TextField
            label="Buscar bienes"
            helperText="Busca por descripción, tipo o código patrimonial."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Descripción institucional o tipo"
            slotProps={{ input: { startAdornment: <Search color="action" sx={{ mr: 1 }} /> } }}
            sx={{ flex: 1 }}
          />
          {search && (
            <Chip
              label={`Búsqueda: ${search}`}
              onDelete={() => {
                setDraft('');
                updateParams({ page: 1, search: '' });
              }}
              color="primary"
              variant="outlined"
            />
          )}
          <Button type="submit" variant="contained" sx={{ minHeight: 48, px: 3.25 }}>
            Buscar
          </Button>
        </Stack>
      </Paper>

      {bienes.isLoading ? (
        <LoadingState />
      ) : bienes.isError ? (
        <ErrorState error={bienes.error} onRetry={() => void bienes.refetch()} />
      ) : !bienes.data?.items.length ? (
        <EmptyState
          message={
            search
              ? 'No se encontraron Bienes tecnológicos con ese criterio de búsqueda.'
              : 'Aún no hay Bienes tecnológicos registrados.'
          }
        />
      ) : (
        <Stack spacing={2}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 1 }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
              <Box
                sx={{
                  display: 'grid',
                  placeItems: 'center',
                  width: 38,
                  height: 38,
                  borderRadius: 2,
                  color: 'primary.main',
                  bgcolor: 'rgba(7, 89, 133, 0.10)',
                }}
              >
                <Inventory2Outlined fontSize="small" />
              </Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                  Resultados del inventario
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Mostrando {bienes.data.items.length} de {bienes.data.pagination.totalItems} bienes
                </Typography>
              </Box>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Página {bienes.data.pagination.page} de {bienes.data.pagination.totalPages}
            </Typography>
          </Stack>
          <BienesTable
            items={bienes.data.items}
            onView={(bienId) => void navigate(`/inventario/bienes/${bienId}`)}
          />
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            sx={{ gap: 2, alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
          >
            <TextField
              select
              label="Resultados por página"
              value={pageSize}
              onChange={(event) => updateParams({ page: 1, pageSize: Number(event.target.value) })}
              sx={{ width: { xs: '100%', sm: 190 } }}
            >
              {PAGE_SIZES.map((size) => (
                <MenuItem key={size} value={size}>
                  {size}
                </MenuItem>
              ))}
            </TextField>
            <Pagination
              page={page}
              count={Math.max(1, bienes.data.pagination.totalPages)}
              onChange={(_, nextPage) => updateParams({ page: nextPage })}
              color="primary"
              showFirstButton
              showLastButton
            />
          </Stack>
        </Stack>
      )}
      <BienFormDialog
        open={creating}
        pending={create.isPending}
        error={create.error instanceof Error ? create.error.message : undefined}
        onClose={() => {
          create.reset();
          setCreating(false);
        }}
        onSubmit={(input) => create.mutate(input)}
      />
    </Stack>
  );
}
