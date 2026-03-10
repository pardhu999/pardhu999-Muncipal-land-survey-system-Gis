import { QueryClient } from '@tanstack/react-query';

/** Default stale time: consider data fresh for 1 minute (avoid refetch on every mount). */
const DEFAULT_STALE_TIME = 60 * 1000;

/** React Query client for app-wide data fetching, caching, and mutations. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: DEFAULT_STALE_TIME,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
