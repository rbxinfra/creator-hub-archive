import { useQuery } from '@tanstack/react-query';
import guacClient from '@modules/clients/guac';

type WasmBehavior = {
  wasmClientAvailable: boolean;
};

/**
 * Whether the WASM client is available based on guac rule.
 */
export default function useWasmClientAvailable(): boolean {
  const { data } = useQuery({
    queryKey: ['wasmBehavior'],
    queryFn: async () => {
      try {
        return await guacClient.loadBehavior<WasmBehavior>('wasm');
      } catch {
        return { wasmClientAvailable: false };
      }
    },
  });

  return data?.wasmClientAvailable === true;
}
