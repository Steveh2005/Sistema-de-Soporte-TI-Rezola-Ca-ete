import { Autocomplete, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { organizacionApi } from '../../organizacion/api/organizacion-api';
import { formatPersonFullName } from '../../../shared/text/person-name';
import { toIsoWithZone } from '../../../shared/dates/institutional-time';

type PersonOption = { id: number; label: string };

export function RemotePersonSelector({
  label = 'Persona responsable',
  value,
  unidadId,
  effectiveAt,
  disabled = false,
  error = false,
  helperText,
  onChange,
}: {
  label?: string;
  value: number | null;
  unidadId: number | null;
  effectiveAt: string;
  disabled?: boolean;
  error?: boolean;
  helperText?: string | undefined;
  onChange: (value: number | null) => void;
}): React.JSX.Element {
  const [input, setInput] = useState('');

  const people = useQuery({
    queryKey: ['organizacion', 'selector', 'persona', unidadId, effectiveAt],
    queryFn: async ({ signal }): Promise<PersonOption[]> => {
      const response = await organizacionApi.personasUnidad(
        unidadId!,
        toIsoWithZone(effectiveAt),
        1,
        100,
        signal,
      );
      return response.items
        .filter((item) => item.estado === 'ACTIVO')
        .map((item) => ({
          id: item.personaId,
          label: formatPersonFullName(item.nombres, item.apellidos),
        }));
    },
    enabled: Boolean(unidadId && effectiveAt),
    staleTime: 15_000,
  });

  const options = people.data ?? [];
  const selected =
    people.isError
      ? null
      : (options.find((option) => option.id === value) ??
        (value ? { id: value, label: 'Persona seleccionada' } : null));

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
      filterOptions={(available, state) =>
        available.filter((option) =>
          option.label
            .toLocaleLowerCase('es-PE')
            .includes(state.inputValue.toLocaleLowerCase('es-PE')),
        )
      }
      onInputChange={(_, next) => setInput(next)}
      onChange={(_, option) => onChange(option?.id ?? null)}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      noOptionsText={people.isError ? 'No fue posible consultar personas' : 'Sin resultados'}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          required
          error={error || people.isError}
          helperText={
            helperText ??
            (people.isError
              ? 'Error al consultar personas de la Unidad.'
              : 'Solo se muestran personas que pertenecen a la Unidad en la fecha efectiva.')
          }
        />
      )}
    />
  );
}
