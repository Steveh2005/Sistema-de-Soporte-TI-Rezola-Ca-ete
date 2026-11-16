import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { httpGet, httpPatch, httpPost } from '../../../shared/api/http-client';
type Row = Record<string, unknown>;
type Kind = 'vlans' | 'subredes' | 'pools' | 'direcciones' | 'interfaces' | 'asignaciones';
const editable: Record<string, string[]> = {
  vlans: ['tag', 'nombre', 'descripcion', 'estado', 'observaciones'],
  subredes: ['descripcion', 'estado', 'observaciones'],
  pools: ['nombre', 'proposito', 'observaciones'],
  direcciones: ['proposito', 'estadoAdministrativo', 'motivo', 'observaciones'],
  interfaces: ['nombreReferencia', 'macHex', 'observaciones'],
};
export function RedRecordDialog({
  kind,
  row,
  onClose,
}: {
  kind: Kind;
  row: Row | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const id = Number(row?.id ?? row?.asignacionRedId);
  const history = useQuery({
    queryKey: ['red', 'history', kind, id],
    queryFn: () => httpGet<Row[]>(`/api/v1/red/${kind}/${id}/historial`),
    enabled: Boolean(row) && kind !== 'asignaciones',
  });
  const update = useMutation({
    mutationFn: () =>
      httpPatch(`/api/v1/red/${kind}/${id}`, {
        ...values,
        version: row?.version,
        mac: values.macHex,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['red', kind] });
      setEdit(false);
    },
  });
  const finish = useMutation({
    mutationFn: () =>
      httpPost(`/api/v1/red/asignaciones/${id}/finalizacion`, {
        version: row?.version,
        vigenteHasta: new Date().toISOString(),
        motivoFin: values.motivoFin,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['red', 'asignaciones'] });
      onClose();
    },
  });
  if (!row) return null;
  const fields = editable[kind] ?? [];
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {kind === 'asignaciones' ? 'Asignación de red' : 'Detalle de Red/IP'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          {!edit &&
            kind !== 'asignaciones' &&
            Object.entries(row)
              .filter(([k]) => !['id', 'version'].includes(k))
              .map(([k, v]) => (
                <Typography key={k}>
                  <b>{k}:</b> {String(v ?? '—')}
                </Typography>
              ))}
          {edit &&
            fields.map((k) => (
              <TextField
                key={k}
                label={k}
                defaultValue={String(row[k] ?? '')}
                onChange={(e) => setValues({ ...values, [k]: e.target.value })}
              />
            ))}
          {kind === 'asignaciones' && (
            <>
              <Typography>
                <b>Tipo:</b> {String(row.tipo)}
              </Typography>
              <Typography>
                <b>IP:</b> {String(row.direccionIpId ?? 'DHCP')}
              </Typography>
              <Typography>
                <b>Inicio:</b> {String(row.vigenteDesde)}
              </Typography>
              {!row.vigenteHasta && (
                <TextField
                  required
                  label="Motivo de finalización"
                  multiline
                  minRows={2}
                  onChange={(e) => setValues({ ...values, motivoFin: e.target.value })}
                />
              )}
            </>
          )}
          <Divider />
          <Typography variant="subtitle2">Historial</Typography>
          {history.isLoading ? (
            'Cargando…'
          ) : history.data?.length ? (
            history.data.map((h, i) => (
              <Typography key={i} variant="body2">
                {String(h.fechaEvento)} · {String(h.accion)} · cuenta{' '}
                {String(h.cuentaUsuarioId ?? '—')}
              </Typography>
            ))
          ) : (
            <Typography variant="body2" color="text.secondary">
              No hay eventos de auditoría disponibles.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cerrar</Button>
        {kind !== 'asignaciones' && (
          <Button onClick={() => setEdit(!edit)}>{edit ? 'Cancelar edición' : 'Editar'}</Button>
        )}
        {edit && (
          <Button variant="contained" disabled={update.isPending} onClick={() => update.mutate()}>
            Guardar
          </Button>
        )}
        {kind === 'asignaciones' && !row.vigenteHasta && (
          <Button
            variant="contained"
            color="warning"
            disabled={!values.motivoFin || finish.isPending}
            onClick={() => finish.mutate()}
          >
            Finalizar asignación
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
