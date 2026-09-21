import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

const institutionalTimeZone = 'America/Lima';

export const toIsoWithZone = (local: string): string => {
  if (!local) return '';
  if (/(?:Z|[+-]\d{2}:\d{2})$/i.test(local)) {
    return local;
  }
  const localWithSeconds = local.length === 16 ? `${local}:00` : local;
  return formatInTimeZone(
    fromZonedTime(localWithSeconds, institutionalTimeZone),
    institutionalTimeZone,
    "yyyy-MM-dd'T'HH:mm:ssXXX",
  );
};

export const nowInLimaLocal = (): string => {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: institutionalTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
};

export const formatLima = (iso: string | null | undefined): string => {
  if (!iso) return 'Vigente';
  try {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: institutionalTimeZone,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

export const isFutureDate = (iso: string | null | undefined): boolean => {
  if (!iso) return false;
  return new Date(iso).getTime() > Date.now();
};
