// React Query hashes keys structurally. Represent host-owned clients, callbacks and
// plugin instances by reference without retaining them after the host unmounts.
const ids = new WeakMap<object, number>();
let nextId = 1;

export const getQuerySourceId = (source: object | undefined): number | null => {
  if (!source) {
    return null;
  }
  const existing = ids.get(source);
  if (existing !== undefined) {
    return existing;
  }
  const id = nextId++;
  ids.set(source, id);
  return id;
};
