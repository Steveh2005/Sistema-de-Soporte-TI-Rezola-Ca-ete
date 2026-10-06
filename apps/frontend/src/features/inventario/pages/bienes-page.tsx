import { Add, Search } from '@mui/icons-material';
import { Box, Button, MenuItem, Pagination, Stack, TextField, Typography } from '@mui/material';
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
    <Stack spacing={2.25}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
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

      <Stack
        component="form"
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ gap: 1, alignItems: { sm: 'flex-start' } }}
        onSubmit={(event) => {
          event.preventDefault();
          updateParams({ page: 1, search: draft.trim() });
        }}
      >
        <TextField
          label="Buscar bienes"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Descripción institucional o tipo"
          slotProps={{ input: { startAdornment: <Search color="action" sx={{ mr: 1 }} /> } }}
          sx={{ flex: 1 }}
        />
        <Button type="submit" variant="contained" sx={{ minHeight: 48, px: 3 }}>
          Buscar
        </Button>
      </Stack>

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
