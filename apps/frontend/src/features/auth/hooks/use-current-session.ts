import { useQuery } from '@tanstack/react-query';
import { currentSession } from '../api/auth-api';
import { authQueryKeys } from '../api/auth-query-keys';

export function useCurrentSession() {
  return useQuery({
    queryKey: authQueryKeys.current,
    queryFn: ({ signal }) => currentSession(signal),
    retry: false,
    staleTime: 30_000,
  });
}
