import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSchema } from '../services/api';

/**
 * Schema fetching and caching hook, powered by React Query: shared cache across
 * components, background refetching when stale (5-min staleTime from the QueryClient defaults).
 */
export function useSchema(connectionId) {
    const queryClient = useQueryClient();

    const { data: schema, isLoading, error } = useQuery({


        queryKey: ['schema', connectionId],

        queryFn: () => fetchSchema(),
        enabled: Boolean(connectionId),
    });

    const refresh = useMutation({
        mutationFn: () => fetchSchema(true),
        onSuccess: async (freshSchema) => {
            const queryKey = ['schema', connectionId];
            await queryClient.cancelQueries({ queryKey, exact: true });
            queryClient.setQueryData(queryKey, freshSchema);
        },
    });

    return {
        schema: schema ?? null,
        isLoading,
        isRefreshing: refresh.isPending,
        error: (refresh.error || error)?.message || null,
        refreshSchema: () => refresh.mutate(),
    };
}
