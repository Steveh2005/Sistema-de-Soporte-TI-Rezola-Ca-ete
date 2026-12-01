import { Autocomplete, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { organizacionApi } from '../api/organizacion-api';

type SelectorKind = 'unidad' | 'ubicacion' | 'funcion';
type Option = { id: number; label: string };
const ROOT_OPTION: Option = { id: 0, label: 'Sin padre / raíz' };

export function RemoteOrganizationSelector({
  kind,
  label,
  value,
  excludeId,
  allowRoot = false,
  error = false,
  helperText,
  disabled = false,
  required = false,
  onChange,
}: {
  kind: SelectorKind;
  label: string;
  value: number | null;
  excludeId?: number | undefined;
  allowRoot?: boolean | undefined;
  error?: boolean | undefined;
  helperText?: string | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  onChange: (value: number | null) => void;
}): React.JSX.Element {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(input.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [input]);

  const result = useQuery<Option[]>({
    queryKey: ['organizacion', 'selector', kind, search],
    queryFn: async ({ signal }) => {
      if (kind === 'unidad') {
        const response = await organizacionApi.unidades(1, 25, search || undefined, signal);
        return response.items
          .filter((item) => item.unidadId !== excludeId && item.estado === 'ACTIVA')
          .map((item) => ({ id: item.unidadId, label: item.nombreOficial }));
      }
      if (kind === 'ubicacion') {
        const response = await organizacionApi.ubicaciones(1, 25, search || undefined, signal);
        return response.items
          .filter((item) => item.ubicacionId !== excludeId && item.estado === 'ACTIVA')
          .map((item) => ({ id: item.ubicacionId, label: item.nombre }));
      }
      const response = await organizacionApi.funciones(1, 25, search || undefined, signal);
      return response.items
        .filter((item) => item.estado === 'ACTIVA')
        .map((item) => ({
          id: item.funcionId,
          label: `${item.codigo} — ${item.nombre}`,
        }));
    },
    staleTime: 15_000,
  });

  const singleQuery = useQuery<Option | null>({
    queryKey: ['organizacion', 'selector-single', kind, value],
    queryFn: async ({ signal }) => {
      if (!value || value <= 0) return null;
      try {
        if (kind === 'unidad') {
          const item = await organizacionApi.unidad(value, signal);
          return { id: item.unidadId, label: item.nombreOficial };
        }
        if (kind === 'ubicacion') {
          const item = await organizacionApi.ubicacion(value, signal);
          return { id: item.ubicacionId, label: item.nombre };
        }
        const item = await organizacionApi.funcion(value, signal);
        return { id: item.funcionId, label: `${item.codigo} — ${item.nombre}` };
      } catch {
        return null;
      }
    },
    enabled: Boolean(value && value > 0 && !result.data?.some((o) => o.id === value)),
    staleTime: 60_000,
  });

  const options = result.data ?? [];
  const known =
    value === null
      ? null
      : (options.find((option) => option.id === value) ??
        singleQuery.data ??
        (result.isError || singleQuery.isError || !value
          ? null
          : { id: value, label: 'Selección actual no disponible' }));

  const selected = value === null ? (allowRoot ? ROOT_OPTION : null) : known;

  const baseOptions = allowRoot ? [ROOT_OPTION, ...options] : options;
  const visible =
    known && known.id !== 0 && !baseOptions.some((o) => o.id === known.id)
      ? [...baseOptions, known]
      : baseOptions;

  return (
    <Autocomplete
      options={visible}
      value={selected}
      loading={result.isLoading || singleQuery.isLoading}
      disabled={disabled}
      inputValue={input}
      onInputChange={(_, next, reason) => {
        setInput(allowRoot && reason !== 'input' && next === ROOT_OPTION.label ? '' : next);
      }}
      onChange={(_, option) => onChange(!option || option.id === 0 ? null : option.id)}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      noOptionsText={result.isError ? 'No fue posible consultar opciones' : 'Sin resultados'}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          required={required}
          error={error || result.isError}
          helperText={
            helperText ??
            (result.isError
              ? 'Error al buscar opciones.'
              : allowRoot
                ? 'Busca por nombre o selecciona "Sin padre / raíz".'
                : 'Busca por nombre legible.')
          }
        />
      )}
    />
  );
}
