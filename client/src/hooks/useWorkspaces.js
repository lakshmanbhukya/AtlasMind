import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchWorkspaces, createWorkspace, updateWorkspace, deleteWorkspace } from '../services/api';
import { workspaceId } from '../lib/utils';

/**
 * Hook for managing saved workspaces with TanStack Query.
 */
export function useWorkspaces(connectionId) {
    const queryClient = useQueryClient();
    const queryKey = ['workspaces', connectionId];

    const {
        data: workspaces = [],
        isFetching,
        error,
        refetch,
    } = useQuery({
        // Per connection, and only once a session exists (see useSchema).
        queryKey,
        queryFn: fetchWorkspaces,
        staleTime: 60000,
        enabled: Boolean(connectionId),
    });

    const applyChange = async (update) => {
        await queryClient.cancelQueries({ queryKey, exact: true });
        queryClient.setQueryData(queryKey, (previous = []) => update(previous));
        queryClient.invalidateQueries({ queryKey, exact: true });
    };

    const createMutation = useMutation({
        mutationFn: createWorkspace,
        onSuccess: (workspace) => applyChange((previous) =>
            [workspace, ...previous.filter((item) => workspaceId(item) !== workspaceId(workspace))]),
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => updateWorkspace(id, data),
        onSuccess: (workspace, { id }) => applyChange((previous) =>
            previous.map((item) => workspaceId(item) === id ? { ...item, ...workspace } : item)),
    });

    const deleteMutation = useMutation({
        mutationFn: deleteWorkspace,
        onSuccess: (_result, id) => applyChange((previous) => previous.filter((item) => workspaceId(item) !== id)),
    });

    return {
        workspaces,
        isFetching,
        error: error?.message || null,
        refetch,
        createWorkspace: createMutation.mutateAsync,
        updateWorkspace: (id, data) => updateMutation.mutateAsync({ id, data }),
        deleteWorkspace: deleteMutation.mutateAsync,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
