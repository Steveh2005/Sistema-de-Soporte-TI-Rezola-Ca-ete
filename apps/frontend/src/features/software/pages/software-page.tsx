import { Alert, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { inventarioApi } from '../../inventario/api/inventario-api';
import { httpGet, httpPost } from '../../../shared/api/http-client';

type Producto = { productoId: number; nombre: string; regimenControl: string; estado: string };
type Version = { versionId: number; productoId: number; etiqueta: string; estado: string };
type Licencia = {
  licenciaId: number;
  productoId: number;
  derechos: number;
  asignadas: number;
  estado: string;
  modalidad: string;
};

export default function SoftwarePage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState('');
  const [regimen, setRegimen] = useState<'LIBRE' | 'CONTROLADO'>('CONTROLADO');
  const [productoId, setProductoId] = useState('');
  const [etiqueta, setEtiqueta] = useState('');
  const [derechos, setDerechos] = useState('');
  const [modalidad, setModalidad] = useState<'PERPETUA' | 'TEMPORAL'>('PERPETUA');
  const [licenciaId, setLicenciaId] = useState('');
  const [bienId, setBienId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [busquedaBien, setBusquedaBien] = useState('');
  const productos = useQuery({
    queryKey: ['software', 'productos'],
    queryFn: () => httpGet<Producto[]>('/api/v1/software/productos'),
  });
  const versiones = useQuery({
    queryKey: ['software', 'versiones', productoId],
    queryFn: () =>
      httpGet<Version[]>(
        `/api/v1/software/versiones${productoId ? `?productoId=${productoId}` : ''}`,
      ),
  });
  const licencias = useQuery({
    queryKey: ['software', 'licencias'],
    queryFn: () => httpGet<Licencia[]>('/api/v1/software/licencias'),
  });
  const bienes = useQuery({
    queryKey: ['software', 'bienes', busquedaBien],
    queryFn: ({ signal }) => inventarioApi.bienes(1, 100, busquedaBien || undefined, signal),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['software'] });
  const crear = useMutation({
    mutationFn: () => httpPost('/api/v1/software/productos', { nombre, regimenControl: regimen }),
    onSuccess: () => {
      setNombre('');
      refresh();
    },
  });
  const crearVersion = useMutation({
    mutationFn: () =>
      httpPost('/api/v1/software/versiones', { productoId: Number(productoId), etiqueta }),
    onSuccess: () => {
      setEtiqueta('');
      refresh();
    },
  });
  const crearLicencia = useMutation({
    mutationFn: () =>
      httpPost('/api/v1/software/licencias', {
        productoId: Number(productoId),
        versionId: versionId ? Number(versionId) : undefined,
        cantidadDerechos: Number(derechos),
        modalidad,
      }),
    onSuccess: refresh,
  });
  const asignar = useMutation({
    mutationFn: () =>
      httpPost(`/api/v1/software/licencias/${licenciaId}/asignaciones`, { bienId: Number(bienId) }),
    onSuccess: refresh,
  });
  const instalar = useMutation({
    mutationFn: () =>
      httpPost('/api/v1/software/instalaciones', {
        bienId: Number(bienId),
        versionId: Number(versionId),
        ...(licenciaId ? { asignacionLicenciaId: Number(licenciaId) } : {}),
      }),
    onSuccess: refresh,
  });
  const error = [crear, crearVersion, crearLicencia, asignar, instalar].some(
    (mutation) => mutation.isError,
  );
  const seleccionarProducto = (value: string) => {
    setProductoId(value);
    setVersionId('');
  };
  return (
    <Stack spacing={2.5}>
      <div>
        <Typography variant="h4">Software y licencias</Typography>
        <Typography color="text.secondary">
          Productos, derechos adquiridos, asignaciones e instalaciones por bien.
        </Typography>
      </div>
      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField
            label="Producto"
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
          />
          <TextField
            select
            label="Régimen"
            value={regimen}
            onChange={(event) => setRegimen(event.target.value as typeof regimen)}
          >
            <MenuItem value="CONTROLADO">Controlado</MenuItem>
            <MenuItem value="LIBRE">Libre</MenuItem>
          </TextField>
          <Button
            variant="contained"
            disabled={!nombre || crear.isPending}
            onClick={() => crear.mutate()}
          >
            Registrar producto
          </Button>
        </Stack>
      </Paper>
      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField
            select
            label="Producto"
            value={productoId}
            onChange={(event) => seleccionarProducto(event.target.value)}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">Seleccione un producto</MenuItem>
            {(productos.data ?? [])
              .filter((producto) => producto.estado === 'ACTIVO')
              .map((producto) => (
                <MenuItem key={producto.productoId} value={producto.productoId}>
                  {producto.nombre} · {producto.regimenControl}
                </MenuItem>
              ))}
          </TextField>
          <TextField
            label="Nueva versión"
            value={etiqueta}
            onChange={(event) => setEtiqueta(event.target.value)}
          />
          <Button
            disabled={!productoId || !etiqueta || crearVersion.isPending}
            onClick={() => crearVersion.mutate()}
          >
            Registrar versión
          </Button>
          <TextField
            type="number"
            label="Derechos"
            value={derechos}
            onChange={(event) => setDerechos(event.target.value)}
          />
          <TextField
            select
            label="Modalidad"
            value={modalidad}
            onChange={(event) => setModalidad(event.target.value as typeof modalidad)}
          >
            <MenuItem value="PERPETUA">Perpetua</MenuItem>
            <MenuItem value="TEMPORAL">Temporal</MenuItem>
          </TextField>
          <Button
            disabled={!productoId || !derechos || crearLicencia.isPending}
            onClick={() => crearLicencia.mutate()}
          >
            Registrar licencia
          </Button>
        </Stack>
      </Paper>
      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField
            label="Buscar bien"
            value={busquedaBien}
            onChange={(event) => setBusquedaBien(event.target.value)}
            helperText="Escriba una descripción para filtrar los bienes"
          />
          <TextField
            select
            label="Bien"
            value={bienId}
            onChange={(event) => setBienId(event.target.value)}
            sx={{ minWidth: 280 }}
          >
            <MenuItem value="">Seleccione un bien</MenuItem>
            {(bienes.data?.items ?? []).map((bien) => (
              <MenuItem key={bien.bienId} value={bien.bienId}>
                {bien.descripcionInstitucional} · {bien.tipoNombre}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Licencia"
            value={licenciaId}
            onChange={(event) => setLicenciaId(event.target.value)}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">Sin licencia (instalación libre)</MenuItem>
            {(licencias.data ?? [])
              .filter((licencia) => !productoId || licencia.productoId === Number(productoId))
              .map((licencia) => (
                <MenuItem key={licencia.licenciaId} value={licencia.licenciaId}>
                  #{licencia.licenciaId} · {licencia.asignadas}/{licencia.derechos} cupos
                </MenuItem>
              ))}
          </TextField>
          <TextField
            select
            label="Versión"
            value={versionId}
            onChange={(event) => setVersionId(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">Seleccione una versión</MenuItem>
            {(versiones.data ?? [])
              .filter((version) => version.estado === 'ACTIVO')
              .map((version) => (
                <MenuItem key={version.versionId} value={version.versionId}>
                  {version.etiqueta}
                </MenuItem>
              ))}
          </TextField>
          <Button
            disabled={!licenciaId || !bienId || asignar.isPending}
            onClick={() => asignar.mutate()}
          >
            Asignar licencia
          </Button>
          <Button
            disabled={!bienId || !versionId || instalar.isPending}
            onClick={() => instalar.mutate()}
          >
            Registrar instalación
          </Button>
        </Stack>
        {error && (
          <Alert severity="error">
            No se pudo completar la operación. Revise permisos, cupos y los datos seleccionados.
          </Alert>
        )}
      </Paper>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Productos</Typography>
        {(productos.data ?? []).map((producto) => (
          <Typography key={producto.productoId}>
            {producto.nombre} · {producto.regimenControl} · {producto.estado}
          </Typography>
        ))}
      </Paper>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Licencias</Typography>
        {(licencias.data ?? []).map((licencia) => (
          <Typography key={licencia.licenciaId}>
            Licencia #{licencia.licenciaId} · {licencia.asignadas}/{licencia.derechos} cupos
            asignados · {licencia.estado}
          </Typography>
        ))}
      </Paper>
    </Stack>
  );
}
