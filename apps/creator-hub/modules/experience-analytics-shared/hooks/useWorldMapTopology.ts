import { useQuery } from '@tanstack/react-query';

/** The JSON belongs to an async chunk, fetched only when a map mounts. */
const useWorldMapTopology = (enabled = true) =>
  useQuery({
    queryKey: ['analytics-world-map-topology'],
    queryFn: async () =>
      (await import('../../../public/assets/analytics/world-highres.topo.json')).default,
    enabled,
    staleTime: Infinity,
    // The parsed JSON stays in the module registry after eviction, so collecting this entry frees
    // nothing and only makes the next map show a spinner.
    gcTime: Infinity,
    retry: false,
  });

export default useWorldMapTopology;
