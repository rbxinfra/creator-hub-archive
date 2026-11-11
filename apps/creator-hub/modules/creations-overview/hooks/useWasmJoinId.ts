import { useQuery } from '@tanstack/react-query';
import { createWasmHash } from '@rbx/wasm-hash';
import { useAuthentication } from '@modules/authentication/providers';

/**
 * Computes the current user's WASM join hash.
 * This happens asynchronously and will be undefined while being computed.
 */
const useWasmJoinId = (): string | undefined => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const { data } = useQuery({
    queryKey: ['wasmJoinId', userId],
    queryFn: () => (userId == null ? null : createWasmHash({ userId })),
    enabled: userId != null,
    staleTime: Infinity,
    retry: false,
  });
  return data ?? undefined;
};

export default useWasmJoinId;
