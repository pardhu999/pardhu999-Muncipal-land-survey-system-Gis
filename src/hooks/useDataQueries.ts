import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from '@tanstack/react-query';
import {
  getParcelById,
  getParcelsWithStatusNew,
  updateParcel,
  type ParcelResponse,
  type ParcelPayload,
} from '../api/config/parcelapi';
import {
  getBuildingById,
  getBuildingsWithStatusNew,
  updateBuilding,
  type BuildingCreatePayload,
  type BuildingDetailsResponse,
  type BuildingResponse,
} from '../api/config/Buildingapi';
import {
  getAssignAreas,
  createAssignArea,
  type AssignAreaRecord,
  type AssignAreaResponse,
} from '../api/config/Assignarea';

// ─── Query key factory (single source of truth for cache keys) ─────────────────
export const queryKeys = {
  parcels: {
    all: ['parcels'] as const,
    list: () => [...queryKeys.parcels.all, 'list'] as const,
    statusNew: () => [...queryKeys.parcels.all, 'statusNew'] as const,
    detail: (id: string) => [...queryKeys.parcels.all, 'detail', id] as const,
  },
  buildings: {
    all: ['buildings'] as const,
    list: () => [...queryKeys.buildings.all, 'list'] as const,
    statusNew: () => [...queryKeys.buildings.all, 'statusNew'] as const,
    detail: (id: string) => [...queryKeys.buildings.all, 'detail', id] as const,
  },
  assignAreas: {
    all: ['assignAreas'] as const,
    list: () => [...queryKeys.assignAreas.all, 'list'] as const,
  },
} as const;

// ─── Parcel hooks ─────────────────────────────────────────────────────────────
export function useParcelsWithStatusNew(
  options?: Omit<UseQueryOptions<ParcelResponse[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.parcels.statusNew(),
    queryFn: getParcelsWithStatusNew,
    ...options,
  });
}

export function useParcelById(
  parcelId: string | null | undefined,
  options?: Omit<UseQueryOptions<ParcelResponse>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.parcels.detail(parcelId ?? ''),
    queryFn: () => getParcelById(parcelId!),
    enabled: !!parcelId,
    ...options,
  });
}

export function useUpdateParcel(
  options?: UseMutationOptions<ParcelResponse, Error, { parcelId: string; payload: Partial<ParcelPayload> }>
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ parcelId, payload }) => updateParcel(parcelId, payload),
    onSuccess: (_, { parcelId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.parcels.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.parcels.detail(parcelId) });
    },
    ...options,
  });
}

// ─── Building hooks ───────────────────────────────────────────────────────────
export function useBuildingsWithStatusNew(
  options?: Omit<UseQueryOptions<BuildingResponse[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.buildings.statusNew(),
    queryFn: getBuildingsWithStatusNew,
    ...options,
  });
}

export function useBuildingById(
  buildingId: string | null | undefined,
  options?: Omit<UseQueryOptions<BuildingDetailsResponse>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.buildings.detail(buildingId ?? ''),
    queryFn: () => getBuildingById(buildingId!),
    enabled: !!buildingId,
    ...options,
  });
}

export function useUpdateBuilding(
  options?: UseMutationOptions<BuildingResponse, Error, { buildingId: string; payload: Partial<BuildingCreatePayload> }>
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ buildingId, payload }) => updateBuilding(buildingId, payload),
    onSuccess: (_, { buildingId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.buildings.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.buildings.detail(buildingId) });
    },
    ...options,
  });
}

// ─── Assign areas hooks ───────────────────────────────────────────────────────
export function useAssignAreas(
  options?: Omit<UseQueryOptions<AssignAreaRecord[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.assignAreas.list(),
    queryFn: getAssignAreas,
    ...options,
  });
}

export function useCreateAssignArea(
  options?: UseMutationOptions<AssignAreaResponse, Error, string>
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assignAreaData: string) => createAssignArea(assignAreaData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assignAreas.all });
    },
    ...options,
  });
}
