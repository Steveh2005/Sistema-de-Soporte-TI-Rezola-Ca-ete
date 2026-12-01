/* eslint-disable react-hooks/set-state-in-effect -- Hidrata el formulario desde el registro seleccionado. */
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Stack,
  TextField,
  Typography,
  Paper,
  Chip,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { fichasBajaApi } from '../api/fichas-baja-api';
import { inventarioApi } from '../../inventario/api/inventario-api';
import { PdfPreviewDialog } from './pdf-preview-dialog';
import { SignaturePadDialog } from './signature-pad-dialog';
import { InventoryCommandDialog, type InventoryCommandKind } from '../../inventario/components/inventory-command-dialog';
import type { InventoryCommandValues } from '../../inventario/schemas/inventory-command.schema';
import { inventarioKeys } from '../../inventario/api/inventario-query-keys';
import { toIsoWithZone } from '../../../shared/dates/institutional-time';

export function FichasBajaPanel({
  fichaPedidoId,
  estado,
  embedded = false,
}: {
  fichaPedidoId: number;
  estado: string;
  embedded?: boolean;
}) {
  const navigate = useNavigate();
  const session = useCurrentSession(),
    qc = useQueryClient(),
    [fechaEvaluacion, setFechaEvaluacion] = useState(new Date().toISOString().slice(0, 10)),
    [bienTecnologicoId, setBienTecnologicoId] = useState(''),
    [busquedaBien, setBusquedaBien] = useState(''),
    [manual, setManual] = useState(''),
    [justificacion, setJustificacion] = useState(''),
    [caracteristicas, setCaracteristicas] = useState(''),
    [diagnostico, setDiagnostico] = useState(''),
    [observaciones, setObservaciones] = useState(''),
    [recomendacion, setRecomendacion] = useState(''),
    [causales, setCausales] = useState<string[]>([]),
    [otros, setOtros] = useState(''),
    [editingId, setEditingId] = useState<number | null>(null),
    [editingVersion, setEditingVersion] = useState(''),
    [inventoryCommand, setInventoryCommand] = useState<InventoryCommandKind | null>(null),
    [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [signatureTarget, setSignatureTarget] = useState<{ id: number; paso: 'ESPECIALISTA' | 'JEFE_UEI' } | null>(null);
  const can = (p: string) => session.data?.permisos.includes(p) ?? false;
  const list = useQuery({
    queryKey: ['fichas-baja', fichaPedidoId],
    queryFn: () => fichasBajaApi.listar(fichaPedidoId),
    enabled: can('soporte.fichas.baja.consultar'),
  });
  const bienes = useQuery({
    queryKey: ['bienes-selector-baja', busquedaBien],
    queryFn: () => inventarioApi.bienes(1, 25, busquedaBien || undefined),
    enabled: estado === 'EN_PROCESO' && can('soporte.fichas.baja.crear'),
  });
  const detalle = useQuery({
    queryKey: ['ficha-baja-detalle', editingId],
    queryFn: () => fichasBajaApi.detalle(editingId!),
    enabled: editingId !== null,
  });
  const versiones = useQuery({
    queryKey: ['ficha-baja-versiones', editingId],
    queryFn: () => fichasBajaApi.versiones(editingId!),
    enabled: editingId !== null,
  });
  const selectedBienId = bienTecnologicoId ? Number(bienTecnologicoId) : null;
  const asignacion = useQuery({
    queryKey: selectedBienId ? inventarioKeys.asignaciones(selectedBienId) : ['asignacion-baja-vacia'],
    queryFn: ({ signal }) => inventarioApi.asignaciones(selectedBienId!, signal),
    enabled: Boolean(selectedBienId),
  });
  const movimiento = useQuery({
    queryKey: selectedBienId ? inventarioKeys.movimientos(selectedBienId) : ['movimiento-baja-vacio'],
    queryFn: ({ signal }) => inventarioApi.movimientos(selectedBienId!, signal),
    enabled: Boolean(selectedBienId),
  });
  useEffect(() => {
    const x = detalle.data;
    if (!x) return;
    setFechaEvaluacion(x.fechaEvaluacion?.slice(0, 10) ?? '');
    setBienTecnologicoId(x.bienTecnologicoId ? String(x.bienTecnologicoId) : '');
    setManual(x.identificacionManual ?? '');
    setCaracteristicas(x.caracteristicasManual ?? '');
    setDiagnostico(x.diagnostico ?? '');
    setJustificacion(x.justificacionBaja ?? '');
    setObservaciones(x.observaciones ?? '');
    setRecomendacion(x.recomendacion ?? '');
    setCausales((x.causales ?? []).map((c: { codigo: string }) => c.codigo));
    setEditingVersion(x.version ?? '');
  }, [detalle.data]);
  const requisito = useMutation({
    mutationFn: (v: boolean) => fichasBajaApi.requisito(fichaPedidoId, v),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['fichas-pedido'] }),
  });
  const input = () => ({
    fechaEvaluacion,
    justificacionBaja: justificacion,
    recomendacion: recomendacion as 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR',
    causales: causales.map((codigo) => ({
      codigo: codigo as never,
      ...(codigo === 'OTROS' ? { detalleOtros: otros } : {}),
    })),
    ...(bienTecnologicoId ? { bienTecnologicoId: Number(bienTecnologicoId) } : {}),
    ...(manual ? { identificacionManual: manual } : {}),
    ...(caracteristicas ? { caracteristicasManual: caracteristicas } : {}),
    ...(diagnostico ? { diagnostico } : {}),
    ...(observaciones ? { observaciones } : {}),
  });
  const crear = useMutation({
    mutationFn: () =>
      editingId
        ? fichasBajaApi.actualizar(editingId, { ...input(), version: editingVersion })
        : fichasBajaApi.crear(fichaPedidoId, input()),
    onSuccess: () => {
      setEditingId(null);
      setEditingVersion('');
      void qc.invalidateQueries({ queryKey: ['fichas-baja', fichaPedidoId] });
      navigate('/administracion/aprobacion-fichas');
    },
  });
  const pdf = useMutation({
    mutationFn: (id: number) => fichasBajaApi.pdf(id),
  });
  const firmaSimulada = useMutation({
    mutationFn: ({ id, paso, firmaDataUrl, firmaX, firmaY }: { id: number; paso: 'ESPECIALISTA' | 'JEFE_UEI'; firmaDataUrl: string; firmaX: number; firmaY: number }) =>
      paso === 'ESPECIALISTA' ? fichasBajaApi.firmaEspecialista(id, firmaDataUrl, firmaX, firmaY) : fichasBajaApi.firmaJefeUei(id, firmaDataUrl, firmaX, firmaY),
    onSuccess: (result, variables) => {
      const versionUrl = `/api/v1/fichas-baja/${variables.id}/versiones/${result.versionId}/archivo`;
      setPdfPreviewUrl(versionUrl);
      void qc.invalidateQueries({ queryKey: ['fichas-baja', fichaPedidoId] });
      void qc.invalidateQueries({ queryKey: ['ficha-baja-versiones', editingId] });
    },
  });
  const actualizarInventario = useMutation({
    mutationFn: ({ kind, values }: { kind: InventoryCommandKind; values: InventoryCommandValues }) => {
      if (!selectedBienId) throw new Error('Seleccione primero un bien inventariado.');
      const iso = toIsoWithZone(values.fecha);
      if (kind === 'cambiar-ambiente') {
        if (!values.ubicacionId) throw new Error('Seleccione un ambiente.');
        return inventarioApi.cambiarAmbiente(selectedBienId, {
          ubicacionDestinoId: values.ubicacionId,
          fechaEfectiva: iso,
          motivo: values.motivo || 'Ficha de baja',
          observaciones: values.observaciones || null,
        });
      }
      const current = asignacion.data?.actual;
      const payload = {
        modalidad: values.modalidad!,
        unidadOrganizacionalId: values.unidadId!,
        personaId: values.modalidad === 'INDIVIDUAL' ? values.personaId : null,
        fechaEfectiva: iso,
        observaciones: values.observaciones || 'Actualización desde Ficha de Baja',
      } as const;
      if (current) return inventarioApi.reasignarAsignacion(selectedBienId, current.asignacionId, { ...payload, version: current.version });
      return inventarioApi.crearAsignacion(selectedBienId, { ...payload, vigenteDesde: iso });
    },
    onSuccess: async () => {
      setInventoryCommand(null);
      if (selectedBienId) {
        await Promise.all([
          qc.invalidateQueries({ queryKey: inventarioKeys.asignaciones(selectedBienId) }),
          qc.invalidateQueries({ queryKey: inventarioKeys.movimientos(selectedBienId) }),
          qc.invalidateQueries({ queryKey: ['ficha-baja-detalle', editingId] }),
        ]);
      }
    },
  });
  const generarPdf = (id: number) => {
    pdf.mutate(id, {
      onSuccess: (result) => {
        const versionUrl = `/api/v1/fichas-baja/${id}/versiones/${result.versionId}/archivo`;
        setPdfPreviewUrl(versionUrl);
      },
    });
  };
  if (!can('soporte.fichas.baja.consultar')) return null;
  return (
    <Stack spacing={1.5} sx={embedded ? { pt: 1 } : { pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
      <Typography variant="subtitle1">Fichas de Baja</Typography>
      {!embedded && estado !== 'ATENDIDO' && can('soporte.fichas.pedido.definir.requisito.fb') && (
        <Stack direction="row" spacing={1}>
          <Button onClick={() => requisito.mutate(true)}>Sí requiere FB</Button>
          <Button onClick={() => requisito.mutate(false)}>No requiere FB</Button>
        </Stack>
      )}
      {estado === 'EN_PROCESO' &&
        (can('soporte.fichas.baja.crear') || can('soporte.fichas.baja.actualizar')) && (
          <>
            {editingId && (
              <Alert severity="info">
                Editando FB {editingId}. Versiones PDF generadas:{' '}
                {versiones.data
                  ?.map((version: { numeroVersion: number }) => `v${version.numeroVersion}`)
                  .join(', ') || 'ninguna'}
                .
              </Alert>
            )}
            <TextField
              label="Buscar bien"
              value={busquedaBien}
              onChange={(e) => setBusquedaBien(e.target.value)}
              helperText="Busca por código patrimonial o descripción."
            />
            {selectedBienId && (
              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'action.hover' }}>
                <Stack spacing={1}>
                  <Typography variant="subtitle2">Asignación del bien</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Completa responsable y ambiente aquí. Se reutilizarán automáticamente en el PDF.
                  </Typography>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <Chip
                      size="small"
                      label={asignacion.data?.actual?.personaNombre || asignacion.data?.actual?.unidadNombre || 'Sin responsable'}
                    />
                    <Chip size="small" label={movimiento.data?.situacionActual?.ubicacionDestinoNombre || 'Sin ambiente'} />
                    <Button size="small" variant="outlined" onClick={() => setInventoryCommand(asignacion.data?.actual ? 'reasignar-asignacion' : 'crear-asignacion')}>
                      {asignacion.data?.actual ? 'Cambiar responsable' : 'Asignar responsable'}
                    </Button>
                    <Button size="small" variant="outlined" onClick={() => setInventoryCommand('cambiar-ambiente')}>
                      {movimiento.data?.situacionActual ? 'Cambiar ambiente' : 'Asignar ambiente'}
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}
            <TextField
              required
              type="date"
              label="Fecha de evaluación"
              value={fechaEvaluacion}
              onChange={(e) => setFechaEvaluacion(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              select
              label="Bien inventariado"
              value={bienTecnologicoId}
              onChange={(e) => setBienTecnologicoId(e.target.value)}
              helperText="Seleccione un bien validado o use identificación manual."
            >
              <MenuItem value="">Sin bien inventariado</MenuItem>
              {(bienes.data?.items ?? []).map((bien) => (
                <MenuItem key={bien.bienId} value={bien.bienId}>
                  {bien.codigoPatrimonial ?? `Bien ${bien.bienId}`} ·{' '}
                  {bien.descripcionInstitucional}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Identificación manual (solo si no está inventariado)"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
            <TextField
              label="Características o detalle técnico adicional"
              multiline
              minRows={2}
              value={caracteristicas}
              onChange={(e) => setCaracteristicas(e.target.value)}
            />
            <TextField
              label="Diagnóstico técnico"
              multiline
              minRows={2}
              value={diagnostico}
              onChange={(e) => setDiagnostico(e.target.value)}
            />
            <TextField
              label="Fundamentación"
              multiline
              minRows={3}
              value={justificacion}
              onChange={(e) => setJustificacion(e.target.value)}
            />
            <TextField
              select
              required
              label="Recomendación"
              value={recomendacion}
              onChange={(e) => setRecomendacion(e.target.value)}
            >
              <MenuItem value="DAR_DE_BAJA">Dar de baja</MenuItem>
              <MenuItem value="RECUPERAR">Recuperar</MenuItem>
              <MenuItem value="REASIGNAR">Reasignar</MenuItem>
            </TextField>
            <Typography variant="subtitle2">Causales de baja</Typography>
            <FormGroup>
              {[
                ['EXCEDENCIA', 'Estado de excedencia'],
                ['OBSOLESCENCIA_TECNICA', 'Obsolescencia técnica'],
                ['REPARACION_ONEROSA', 'Mantenimiento o reparación onerosa'],
                ['SINIESTRO_DESTRUCCION', 'Siniestro o destrucción'],
                ['REPOSICION', 'Reposición'],
                ['CHATARRA', 'Estado de chatarra'],
                ['RAEE', 'Residuos de aparatos eléctricos y electrónicos (RAEE)'],
                ['OTROS', 'Otros'],
              ].map((causal) => {
                const codigo = causal[0] ?? '';
                const etiqueta = causal[1] ?? '';
                return (
                  <FormControlLabel
                    key={codigo}
                    label={etiqueta}
                    control={
                      <Checkbox
                        checked={causales.includes(codigo)}
                        onChange={(e) =>
                          setCausales(
                            e.target.checked
                              ? [...causales, codigo]
                              : causales.filter((x) => x !== codigo),
                          )
                        }
                      />
                    }
                  />
                );
              })}
            </FormGroup>
            {causales.includes('OTROS') && (
              <TextField
                required
                label="Describa otros"
                value={otros}
                onChange={(e) => setOtros(e.target.value)}
              />
            )}
            <TextField
              label="Observaciones"
              multiline
              minRows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
            />
            <Button
              variant="outlined"
              disabled={
                (!manual && !bienTecnologicoId) ||
                (!editingId && !can('soporte.fichas.baja.crear')) ||
                (Boolean(editingId) && !can('soporte.fichas.baja.actualizar')) ||
                !recomendacion ||
                !causales.length ||
                (causales.includes('OTROS') && !otros) ||
                crear.isPending
              }
              onClick={() => crear.mutate()}
            >
              {editingId ? 'Guardar cambios' : 'Crear Ficha de Baja'}
            </Button>
          </>
        )}
      {crear.isError && (
        <Alert severity="error">La FP debe requerir FB para crear el borrador.</Alert>
      )}
      {pdf.isError && (
        <Alert severity="error">
          {pdf.error instanceof Error
            ? pdf.error.message
            : 'No se pudo generar el PDF provisional de la Ficha de Baja.'}
        </Alert>
      )}
      {(list.data ?? []).map((x) => (
        <Stack direction="row" key={x.fichaBajaId}>
          <Typography sx={{ flex: 1 }}>
            FB {x.fichaBajaId} ·{' '}
            {x.identificacionManual ||
              `Bien inventariado ${x.bienTecnologicoId ?? 'no consignado'}`}{' '}
            · Estado: {x.estado || 'BORRADOR'}
          </Typography>
          {can('soporte.fichas.baja.actualizar') && estado === 'EN_PROCESO' && (
            <Button onClick={() => setEditingId(x.fichaBajaId)}>Editar</Button>
          )}
          {can('soporte.fichas.baja.generar.pdf') && (
            <Button disabled={pdf.isPending} onClick={() => generarPdf(x.fichaBajaId)}>
              {pdf.isPending ? 'Generando PDF...' : 'PDF provisional'}
            </Button>
          )}
          {import.meta.env.DEV && can('soporte.fichas.baja.firmar.especialista') && !x.firmaEspecialista && (
            <Button
              disabled={firmaSimulada.isPending}
              onClick={() => setSignatureTarget({ id: x.fichaBajaId, paso: 'ESPECIALISTA' })}
            >
              Firmar como Especialista
            </Button>
          )}
          {import.meta.env.DEV && can('soporte.fichas.baja.firmar.jefe.uei') && !x.firmaJefeUei && (
            <Button disabled={firmaSimulada.isPending} onClick={() => setSignatureTarget({ id: x.fichaBajaId, paso: 'JEFE_UEI' })}>Firmar como Jefe UEI</Button>
          )}
          <Chip size="small" color={x.firmaEspecialista && x.firmaJefeUei ? 'success' : x.firmaEspecialista || x.firmaJefeUei ? 'warning' : 'default'} label={x.firmaEspecialista && x.firmaJefeUei ? 'Firmada: Especialista y Jefe UEI' : x.firmaEspecialista ? 'Pendiente: Jefe UEI' : x.firmaJefeUei ? 'Pendiente: Especialista' : 'Pendiente: ambas firmas'} />
        </Stack>
      ))}
      <PdfPreviewDialog
        open={Boolean(pdfPreviewUrl)}
        title="Vista previa de Ficha de Baja"
        url={pdfPreviewUrl}
        onClose={() => setPdfPreviewUrl(null)}
      />
      <SignaturePadDialog open={signatureTarget !== null} pending={firmaSimulada.isPending} initialPosition={signatureTarget?.paso === 'ESPECIALISTA' ? { x: 23, y: 84 } : { x: 50, y: 84 }} onClose={() => setSignatureTarget(null)} onConfirm={({ dataUrl, x, y }) => { const target = signatureTarget!; firmaSimulada.mutate({ id: target.id, paso: target.paso, firmaDataUrl: dataUrl, firmaX: x, firmaY: y }, { onSuccess: () => setSignatureTarget(null) }); }} />
      {inventoryCommand && (
        <InventoryCommandDialog
          open
          kind={inventoryCommand}
          pending={actualizarInventario.isPending}
          error={actualizarInventario.error instanceof Error ? actualizarInventario.error.message : undefined}
          onClose={() => setInventoryCommand(null)}
          onSubmit={(values) => actualizarInventario.mutate({ kind: inventoryCommand, values })}
        />
      )}
    </Stack>
  );
}
