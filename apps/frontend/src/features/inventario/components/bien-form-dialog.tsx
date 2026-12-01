import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { inventarioApi } from '../api/inventario-api';
import { inventarioKeys } from '../api/inventario-query-keys';
import { bienFormSchema, type BienFormValues } from '../schemas/bien-form.schema';
import type { BienTecnologico, CrearBienInput } from '../types/inventario';

const EMPTY_VALUES: BienFormValues = {
  tipoId: 0,
  marcaId: null,
  modeloId: null,
  modeloManual: '',
  codigoPatrimonial: '',
  codigoInventario: '',
  numeroSerie: '',
  descripcionInstitucional: '',
  color: '',
  fechaAdquisicion: '',
  condicion: 'OPERATIVO',
  estadoTecnico: 'BUENO',
  estadoPatrimonial: 'ACTIVO',
  estadoValidacion: 'PENDIENTE_VALIDACION',
  observaciones: '',
  caracteristicas: {},
};

function valuesFor(item?: BienTecnologico): BienFormValues {
  if (!item) return EMPTY_VALUES;
  return {
    tipoId: item.tipoId,
    marcaId: item.marcaId,
    modeloId: null,
    modeloManual: item.modeloDenominacion ?? '',
    codigoPatrimonial: '',
    codigoInventario: '',
    numeroSerie: '',
    descripcionInstitucional: item.descripcionInstitucional,
    color: item.color ?? '',
    fechaAdquisicion: item.fechaAdquisicion?.slice(0, 10) ?? '',
    condicion: item.condicion,
    estadoTecnico: item.estadoTecnico,
    estadoPatrimonial: item.estadoPatrimonial,
    estadoValidacion: item.estadoValidacion,
    observaciones: item.observaciones ?? '',
    caracteristicas: Object.fromEntries(
      item.caracteristicas.map((value) => [String(value.caracteristicaId), value.valor]),
    ),
  };
}

function apiErrorMessage(error: unknown): string | undefined {
  return error instanceof Error ? error.message : undefined;
}

export function BienFormDialog({
  open,
  item,
  pending = false,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  item?: BienTecnologico;
  pending?: boolean;
  error?: string | undefined;
  onClose: () => void;
  onSubmit: (input: CrearBienInput) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const fullscreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [plantillaBienId, setPlantillaBienId] = useState('');
  const {
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<BienFormValues>({
    resolver: zodResolver(bienFormSchema),
    defaultValues: EMPTY_VALUES,
  });
  const tipoId = useWatch({ control, name: 'tipoId' });

  useEffect(() => {
    if (open) reset(valuesFor(item));
  }, [item, open, reset]);

  const handleClose = () => {
    setPlantillaBienId('');
    onClose();
  };

  const bienesAnteriores = useQuery({
    queryKey: inventarioKeys.bienes(1, 50, ''),
    queryFn: ({ signal }) => inventarioApi.bienes(1, 50, undefined, signal),
    enabled: open && !item,
  });

  const tipos = useQuery({
    queryKey: inventarioKeys.tiposElemento,
    queryFn: ({ signal }) => inventarioApi.tiposElemento(signal),
    enabled: open,
  });
  const marcas = useQuery({
    queryKey: inventarioKeys.marcas,
    queryFn: ({ signal }) => inventarioApi.marcas(signal),
    enabled: open,
  });
  const configuration = useQuery({
    queryKey: inventarioKeys.caracteristicas(tipoId || 0),
    queryFn: ({ signal }) => inventarioApi.caracteristicas(tipoId, signal),
    enabled: open && tipoId > 0,
  });

  const submit = (values: BienFormValues) => {
    let missing = false;
    for (const config of configuration.data ?? []) {
      const value = values.caracteristicas[String(config.caracteristicaId)];
      if (config.esObligatoria && (value === undefined || value === '')) {
        setError(`caracteristicas.${config.caracteristicaId}`, {
          message: 'Esta característica es obligatoria.',
        });
        missing = true;
      }
    }
    if (missing) return;

    const existing = new Map(
      item?.caracteristicas.map((value) => [value.caracteristicaId, value]) ?? [],
    );
    const caracteristicas = (configuration.data ?? []).flatMap((config) => {
      const raw = values.caracteristicas[String(config.caracteristicaId)];
      if (raw === undefined || raw === '') return [];
      let valor: string | number | boolean = raw;
      if (
        config.tipoValor === 'ENTERO' ||
        config.tipoValor === 'DECIMAL' ||
        config.tipoValor === 'OPCION'
      ) {
        valor = Number(raw);
      } else if (config.tipoValor === 'BOOLEANO') {
        valor = raw === true || raw === 'true';
      }
      const prior = existing.get(config.caracteristicaId);
      return [
        {
          caracteristicaId: config.caracteristicaId,
          valor,
          ...(prior ? { version: prior.version } : {}),
        },
      ];
    });

    onSubmit({
      tipoId: values.tipoId,
      marcaId: values.marcaId,
      modeloId: null,
      modeloManual: values.modeloManual.trim() || null,
      codigoPatrimonial: values.codigoPatrimonial.trim() || null,
      codigoInventario: values.codigoInventario.trim() || null,
      numeroSerie: values.numeroSerie.trim() || null,
      descripcionInstitucional: values.descripcionInstitucional.trim(),
      color: values.color.trim() || null,
      fechaAdquisicion: values.fechaAdquisicion || null,
      condicion: values.condicion,
      estadoTecnico: values.estadoTecnico,
      estadoPatrimonial: values.estadoPatrimonial,
      estadoValidacion: values.estadoValidacion,
      observaciones: values.observaciones.trim() || null,
      caracteristicas,
    } as CrearBienInput);
  };

  const catalogError = tipos.error ?? marcas.error ?? configuration.error;

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : handleClose}
      fullScreen={fullscreen}
      fullWidth
      maxWidth="md"
    >
      <DialogTitle>{item ? 'Editar Bien tecnológico' : 'Registrar Bien tecnológico'}</DialogTitle>
      <form onSubmit={(event) => void handleSubmit(submit)(event)}>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            {(error || catalogError) && (
              <Alert severity="error">{error ?? apiErrorMessage(catalogError)}</Alert>
            )}
            {!item && (
              <TextField
                select
                label="Usar datos anteriores (opcional)"
                value={plantillaBienId}
                disabled={bienesAnteriores.isLoading}
                helperText="Carga los datos de un bien registrado para editarlos. El código patrimonial queda vacío para evitar duplicados."
                onChange={(event) => {
                  const value = event.target.value;
                  setPlantillaBienId(value);
                  if (!value) {
                    reset(EMPTY_VALUES);
                    return;
                  }
                  void inventarioApi.bien(Number(value)).then((detalle) => {
                    reset(valuesFor(detalle));
                  });
                }}
              >
                <MenuItem value="">No usar datos anteriores</MenuItem>
                {(bienesAnteriores.data?.items ?? []).map((bien) => (
                  <MenuItem key={bien.bienId} value={bien.bienId}>
                    {bien.descripcionInstitucional}
                    {bien.codigoPatrimonial ? ` · ${bien.codigoPatrimonial}` : ''}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <Controller
              name="tipoId"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  label="Tipo de elemento"
                  required
                  error={Boolean(errors.tipoId)}
                  helperText={errors.tipoId?.message}
                  onChange={(event) => {
                    field.onChange(Number(event.target.value));
                    setValue('marcaId', null);
                    setValue('modeloId', null);
                    setValue('modeloManual', '');
                    setValue('caracteristicas', {});
                  }}
                >
                  <MenuItem value={0} disabled>
                    Seleccione
                  </MenuItem>
                  {(tipos.data ?? []).map((option) => (
                    <MenuItem key={option.tipoId} value={option.tipoId}>
                      {option.nombre}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Controller
                name="marcaId"
                control={control}
                render={({ field }) => (
                  <TextField
                    select
                    fullWidth
                    label="Marca"
                    value={field.value ?? ''}
                    onChange={(event) => {
                      field.onChange(event.target.value === '' ? null : Number(event.target.value));
                    }}
                  >
                    <MenuItem value="">Sin marca</MenuItem>
                    {(marcas.data ?? []).map((option) => (
                      <MenuItem key={option.marcaId} value={option.marcaId}>
                        {option.nombre}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                name="modeloManual"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Modelo (escrito manualmente)"
                    placeholder="Ej. LaserJet Pro M404dn"
                    helperText="Ingrese el modelo tal como aparece en la etiqueta del equipo."
                  />
                )}
              />
            </Stack>
            {!item && (
              <Controller
                name="numeroSerie"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Número de serie"
                    helperText="Opcional. Se guardará como identificador SERIE del bien."
                  />
                )}
              />
            )}
            {!item && (
              <Controller
                name="codigoInventario"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Código de inventario"
                    helperText="Opcional. Puedes completarlo después desde Identificadores del bien."
                  />
                )}
              />
            )}
            <Controller
              name="descripcionInstitucional"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Descripción institucional"
                  required
                  error={Boolean(errors.descripcionInstitucional)}
                  helperText={errors.descripcionInstitucional?.message}
                />
              )}
            />
            {!item && (
              <Controller
                name="codigoPatrimonial"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Código patrimonial"
                    helperText="Opcional. Debe ser único si la institución lo registra como global."
                  />
                )}
              />
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Controller
                name="color"
                control={control}
                render={({ field }) => <TextField {...field} fullWidth label="Color" />}
              />
              <Controller
                name="fechaAdquisicion"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    type="date"
                    label="Fecha de adquisición"
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                )}
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Controller
                name="condicion"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select fullWidth label="Condición">
                    <MenuItem value="OPERATIVO">Operativo</MenuItem>
                    <MenuItem value="INOPERATIVO">Inoperativo</MenuItem>
                  </TextField>
                )}
              />
              <Controller
                name="estadoTecnico"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select fullWidth label="Estado técnico">
                    <MenuItem value="BUENO">Bueno</MenuItem>
                    <MenuItem value="REGULAR">Regular</MenuItem>
                    <MenuItem value="MALO_POR_REPARAR">Malo por reparar</MenuItem>
                    <MenuItem value="MALO_PARA_BAJA">Malo para baja</MenuItem>
                  </TextField>
                )}
              />
            </Stack>
            {(configuration.data ?? []).map((config) => {
              const name = `caracteristicas.${config.caracteristicaId}` as const;
              const unit = config.unidadMedidaNombre ?? config.unidadMedidaCodigo;
              return (
                <Controller
                  key={config.caracteristicaId}
                  name={name}
                  control={control}
                  render={({ field }) =>
                    config.tipoValor === 'BOOLEANO' ? (
                      <FormControlLabel
                        control={
                          <Switch
                            checked={field.value === true || field.value === 'true'}
                            onChange={(_, checked) => field.onChange(checked)}
                          />
                        }
                        label={`${config.nombre}${config.esObligatoria ? ' *' : ''}`}
                      />
                    ) : (
                      <TextField
                        {...field}
                        value={field.value ?? ''}
                        select={config.tipoValor === 'OPCION'}
                        type={
                          config.tipoValor === 'ENTERO' || config.tipoValor === 'DECIMAL'
                            ? 'number'
                            : config.tipoValor === 'FECHA'
                              ? 'date'
                              : 'text'
                        }
                        label={`${config.nombre}${unit ? ` (${unit})` : ''}`}
                        required={config.esObligatoria}
                        error={Boolean(errors.caracteristicas?.[String(config.caracteristicaId)])}
                        helperText={
                          errors.caracteristicas?.[String(config.caracteristicaId)]?.message
                        }
                        slotProps={
                          config.tipoValor === 'FECHA'
                            ? { inputLabel: { shrink: true } }
                            : undefined
                        }
                      >
                        {config.tipoValor === 'OPCION' ? (
                          <MenuItem value="">Seleccione</MenuItem>
                        ) : null}
                        {config.opciones.map((option) => (
                          <MenuItem key={option.opcionId} value={String(option.opcionId)}>
                            {option.nombre}
                          </MenuItem>
                        ))}
                      </TextField>
                    )
                  }
                />
              );
            })}
            <Controller
              name="observaciones"
              control={control}
              render={({ field }) => (
                <TextField {...field} label="Observaciones" multiline minRows={3} />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending || Boolean(catalogError)}>
            {item ? 'Guardar cambios' : 'Registrar Bien'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
