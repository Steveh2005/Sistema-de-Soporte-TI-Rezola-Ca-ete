import { Autocomplete, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { inventarioApi } from '../../inventario/api/inventario-api';
import { organizacionApi } from '../../organizacion/api/organizacion-api';
import { formatPersonFullName } from '../../../shared/text/person-name';

type Option = { id: number; label: string };

function useDelayedSearch(input: string): string {
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(input.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [input]);
  return search;
}

export function SupportPersonSelector({
  value,
  disabled = false,
  error = false,
  helperText,
  onChange,
}: {
  value: number | null;
  disabled?: boolean;
  error?: boolean;
  helperText?: string | undefined;
  onChange: (value: number | null) => void;
}) {
  const [input, setInput] = useState('');
  const search = useDelayedSearch(input);
  const people = useQuery({
    queryKey: ['soporte', 'selector', 'personas', search],
    queryFn: async ({ signal }): Promise<Option[]> => {
      const response = await organizacionApi.personas(1, 25, search, signal);
      return response.items
        .filter((person) => person.estado === 'ACTIVO')
        .map((person) => ({
          id: person.personaId,
          label: formatPersonFullName(person.nombres, person.apellidos),
        }));
    },
    enabled: search.length >= 2,
    staleTime: 15_000,
  });
  const options = people.data ?? [];
  const selected =
    options.find((option) => option.id === value) ??
    (value ? { id: value, label: `Persona #${value}` } : null);

  return (
    <Autocomplete
      options={
        selected && !options.some((option) => option.id === selected.id)
          ? [...options, selected]
          : options
      }
      value={selected}
      inputValue={input}
      loading={people.isLoading}
      disabled={disabled}
      onInputChange={(_, next) => setInput(next)}
      onChange={(_, option) => onChange(option?.id ?? null)}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      noOptionsText={search.length < 2 ? 'Escribe al menos 2 caracteres' : 'Sin resultados'}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Persona solicitante (opcional)"
          error={error || people.isError}
          helperText={
            helperText ?? (people.isError ? 'No fue posible buscar personas.' : undefined)
          }
        />
      )}
    />
  );
}

export function SupportAssetSelector({
  value,
  disabled = false,
  error = false,
  helperText,
  onChange,
}: {
  value: number | null;
  disabled?: boolean;
  error?: boolean;
  helperText?: string | undefined;
  onChange: (value: number | null) => void;
}) {
  const [input, setInput] = useState('');
  const search = useDelayedSearch(input);
  const assets = useQuery({
    queryKey: ['soporte', 'selector', 'bienes', search],
    queryFn: async ({ signal }): Promise<Option[]> => {
      const response = await inventarioApi.bienes(1, 25, search || undefined, signal);
      return response.items.map((asset) => ({
        id: asset.bienId,
        label: `${asset.descripcionInstitucional} · ${asset.tipoNombre}`,
      }));
    },
    enabled: search.length >= 2,
    staleTime: 15_000,
  });
  const options = assets.data ?? [];
  const selected =
    options.find((option) => option.id === value) ??
    (value ? { id: value, label: `Bien #${value}` } : null);

  return (
    <Autocomplete
      options={
        selected && !options.some((option) => option.id === selected.id)
          ? [...options, selected]
          : options
      }
      value={selected}
      inputValue={input}
      loading={assets.isLoading}
      disabled={disabled}
      onInputChange={(_, next) => setInput(next)}
      onChange={(_, option) => onChange(option?.id ?? null)}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      noOptionsText={search.length < 2 ? 'Escribe al menos 2 caracteres' : 'Sin resultados'}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Bien tecnológico (opcional)"
          error={error || assets.isError}
          helperText={helperText ?? (assets.isError ? 'No fue posible buscar Bienes.' : undefined)}
        />
      )}
    />
  );
}
