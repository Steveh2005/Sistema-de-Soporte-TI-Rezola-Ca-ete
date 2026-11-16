import { PlayArrow, TaskAlt } from '@mui/icons-material';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { atencionFichaPedidoApi } from '../api/atencion-ficha-pedido-api';

const fechaHora = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Lima',
});

export function AtencionFichaPedidoPanel({
  fichaPedidoId,
  estado,
  requiereDocumentos = false,
}: {
  fichaPedidoId: number;
  estado: string;
  requiereDocumentos?: boolean;
}) {
  const session = useCurrentSession();
  const qc = useQueryClient();
  const can = session.data?.permisos.includes('soporte.fichas.pedido.atender') ?? false;
  const [diagnostico, setDiagnostico] = useState('');
  const [acciones, setAcciones] = useState('');
  const [solucion, setSolucion] = useState('');
  const [guardada, setGuardada] = useState(false);
  const [resultado, setResultado] = useState<'EN_PROCESO' | 'ATENDIDO'>();
  const historial = useQuery({
    queryKey: ['fichas-pedido', fichaPedidoId, 'intervenciones'],
    queryFn: ({ signal }) => atencionFichaPedidoApi.listarIntervenciones(fichaPedidoId, signal),
    enabled: estado !== 'PENDIENTE',
  });
  const m = useMutation({
    mutationFn: async (accion: 'iniciar' | 'registrar' | 'confirmar') => {
      if (accion === 'iniciar') {
        await atencionFichaPedidoApi.iniciar(fichaPedidoId);
        return;
      }
      if (!requiereDocumentos) {
        const cierre = await atencionFichaPedidoApi.cerrarSimple(
          fichaPedidoId,
          accion === 'registrar'
            ? { diagnostico, accionesRealizadas: acciones, solucionAplicada: solucion }
            : undefined,
        );
        setResultado(cierre.estado);
        return;
      }
      if (accion === 'registrar') {
        await atencionFichaPedidoApi.intervenir(fichaPedidoId, {
          diagnostico,
          accionesRealizadas: acciones,
          solucionAplicada: solucion,
        });
        setGuardada(true);
        setDiagnostico('');
        setAcciones('');
        setSolucion('');
      }
      const confirmacion = await atencionFichaPedidoApi.confirmar(fichaPedidoId);
      setResultado(confirmacion.estado);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['fichas-pedido'] }),
  });
  const ejecutar = (accion: 'iniciar' | 'registrar' | 'confirmar') => {
    setGuardada(false);
    setResultado(undefined);
    m.mutate(accion);
  };
  const puedeConfirmar = historial.data?.some((item) => item.diagnostico && item.solucionAplicada);
  return (
    <Stack spacing={1.5} sx={{ mt: 2, borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
      <Typography variant="subtitle1">Atención técnica</Typography>
      {resultado && (
        <Alert severity="success">
          {resultado === 'ATENDIDO'
            ? 'Atención confirmada. La ficha pasó a ATENDIDO.'
            : 'Atención técnica confirmada. La ficha sigue EN PROCESO por el cierre documental.'}
        </Alert>
      )}
      {m.isError && (
        <Alert severity={guardada ? 'warning' : 'error'}>
          {guardada ? 'La intervención quedó registrada. La confirmación sigue pendiente. ' : ''}
          {m.error.message}
        </Alert>
      )}
      {can && estado === 'PENDIENTE' && (
        <Button
          startIcon={<PlayArrow />}
          variant="contained"
          disabled={m.isPending}
          onClick={() => ejecutar('iniciar')}
        >
          Iniciar atención
        </Button>
      )}
      {can && estado === 'EN_PROCESO' && resultado !== 'ATENDIDO' && (
        <>
          <TextField
            label="Diagnóstico"
            required={!requiereDocumentos}
            multiline
            minRows={2}
            disabled={m.isPending}
            value={diagnostico}
            onChange={(e) => setDiagnostico(e.target.value)}
          />
          <TextField
            required
            label="Acciones realizadas"
            multiline
            minRows={2}
            disabled={m.isPending}
            value={acciones}
            onChange={(e) => setAcciones(e.target.value)}
          />
          <TextField
            label="Solución aplicada"
            required={!requiereDocumentos}
            multiline
            minRows={2}
            disabled={m.isPending}
            value={solucion}
            onChange={(e) => setSolucion(e.target.value)}
          />
          <Button
            disabled={
              !acciones.trim() ||
              (!requiereDocumentos && (!diagnostico.trim() || !solucion.trim())) ||
              m.isPending
            }
            startIcon={<TaskAlt />}
            variant="contained"
            onClick={() => ejecutar('registrar')}
          >
            {m.isPending && m.variables === 'registrar'
              ? 'Registrando atención…'
              : requiereDocumentos
                ? 'Registrar y confirmar atención'
                : 'Registrar y cerrar atención simple'}
          </Button>
          {puedeConfirmar && !resultado && (
            <Button disabled={m.isPending} onClick={() => ejecutar('confirmar')}>
              {requiereDocumentos
                ? 'Confirmar atención registrada'
                : 'Cerrar con la atención registrada'}
            </Button>
          )}
        </>
      )}
      {estado !== 'PENDIENTE' && (
        <>
          <Typography variant="subtitle2">Historial de intervenciones</Typography>
          {historial.isPending && <Typography>Cargando intervenciones…</Typography>}
          {historial.isError && <Alert severity="error">No se pudo consultar el historial.</Alert>}
          {historial.data?.length === 0 && <Typography>Sin intervenciones registradas.</Typography>}
          {historial.data?.map((item) => (
            <Stack key={item.secuencia} sx={{ border: 1, borderColor: 'divider', p: 1.5 }}>
              <Typography variant="subtitle2">
                Intervención {item.secuencia} · {fechaHora.format(new Date(item.fecha))}
              </Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>
                Diagnóstico: {item.diagnostico ?? 'No consignado'}
              </Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>
                Acciones realizadas: {item.accionesRealizadas}
              </Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>
                Solución aplicada: {item.solucionAplicada ?? 'No consignada'}
              </Typography>
            </Stack>
          ))}
        </>
      )}
    </Stack>
  );
}
