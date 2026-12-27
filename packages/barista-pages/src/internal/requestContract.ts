import { useState } from 'react';
import type { AccessRequests, ContentRequests } from '../types/content';
import { validateId } from './requestRuntime';

/** Structure is invariant within a mounted stage; inputs, keys and outcomes can change. */
export function useRequestContract(
  requests: AccessRequests | ContentRequests,
  accessIds: readonly string[] = [],
) {
  const signature = Object.entries<AccessRequests[string] | ContentRequests[string]>(requests)
    .map(([key, request]) => {
      if (key !== request.id) {
        throw new Error('Request record keys must match declaration IDs');
      }

      validateId(key);
      if (accessIds.includes(key)) {
        throw new Error('Request IDs must be unique across access and content');
      }

      return `${key}:${request.kind}:${request.purpose}:${request.requirement}`;
    })
    .join('|');

  const [initial] = useState(signature);
  if (initial !== signature) {
    throw new Error('Request declarations must retain their IDs, order, roles, and requirements');
  }
}
