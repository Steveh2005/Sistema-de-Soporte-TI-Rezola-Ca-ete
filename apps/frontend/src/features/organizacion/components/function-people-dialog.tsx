import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { organizacionApi } from '../api/organizacion-api';
import type { Funcion } from '../types/organizacion';
import { formatLima, nowInLimaLocal, toIsoWithZone } from '../utils/dates';
import { EmptyState, ErrorState, LoadingState } from './page-state';

export function FunctionPeopleDialog({
  funcion,
  onClose,
}: {
  funcion: Funcion | undefined;
  onClose: () => void;
}): React.JSX.Element {
  const [page, setPage] = useState(1);
  const [localInstant, setLocalInstant] = useState(nowInLimaLocal());
  const isoInstant = toIsoWithZone(localInstant);

  const people = useQuery({
    queryKey: ['organizacion', 'funcion', funcion?.funcionId, 'personas', isoInstant, page],
    queryFn: ({ signal }) =>
      organizacionApi.personasFuncion(funcion!.funcionId, isoInstant, page, 25, signal),
    enabled: Boolean(funcion),
  });

  const histories = useQueries({
    queries: (people.data?.items ?? []).map((person) => ({
      queryKey: ['organizacion', 'persona', person.personaId, 'functions'],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        organizacionApi.historialFunciones(person.personaId, signal),
      enabled: Boolean(funcion),
    })),
  });

  return (
    <Dialog open={Boolean(funcion)} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>
        Personas asociadas: {funcion?.nombre} ({funcion?.codigo})
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Box sx={{ maxWidth: 320 }}>
            <TextField
              label="Vigentes en fecha/hora (America/Lima)"
              type="datetime-local"
              size="small"
              fullWidth
              value={localInstant}
              onChange={(e) => {
                setLocalInstant(e.target.value);
                setPage(1);
              }}
              slotProps={{ inputLabel: { shrink: true } }}
              helperText="Consulta las Personas con asignación vigente en ese instante."
            />
          </Box>

          {people.isLoading ? (
            <LoadingState />
          ) : people.isError ? (
            <ErrorState error={people.error} />
          ) : !people.data?.items.length ? (
            <EmptyState message="No hay Personas vigentes asociadas a esta función en la fecha indicada." />
          ) : (
            <Stack spacing={1}>
              {people.data.items.map((person, index) => {
                const assignment = histories[index]?.data?.find(
                  (item) =>
                    item.funcionId === funcion?.funcionId &&
                    item.vigenteDesde <= isoInstant &&
                    (!item.vigenteHasta || isoInstant < item.vigenteHasta),
                );
                return (
                  <Card key={person.personaId} variant="outlined">
                    <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        sx={{
                          justifyContent: 'space-between',
                          alignItems: { sm: 'center' },
                          gap: 1,
                        }}
                      >
                        <Box>
                          <Typography sx={{ fontWeight: 700 }}>
                            {person.nombres} {person.apellidos}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Estado: {person.estado}
                          </Typography>
                        </Box>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                        >
                          {assignment ? (
                            <>
                              <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={assignment.modalidad}
                              />
                              <Typography variant="body2" sx={{ fontSize: 12 }}>
                                {formatLima(assignment.vigenteDesde)} —{' '}
                                {formatLima(assignment.vigenteHasta)}
                              </Typography>
                            </>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              Cargando vigencia...
                            </Typography>
                          )}
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })}
              {people.data.pagination.totalPages > 1 && (
                <Pagination
                  page={page}
                  count={people.data.pagination.totalPages}
                  onChange={(_, value) => setPage(value)}
                  sx={{ mt: 2, alignSelf: 'center' }}
                />
              )}
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
}
