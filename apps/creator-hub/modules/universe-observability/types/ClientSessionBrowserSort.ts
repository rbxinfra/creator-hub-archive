import { z } from 'zod';

/**
 * The order the session browser table is sorted in. The columns are the ones the table sorts on
 * its own; every other column has no sort.
 */
export const ClientSessionBrowserSortSchema = z.object({
  columnId: z.enum(['sessionStart', 'sessionDuration', 'minFps', 'maxMemoryUsage']),
  direction: z.enum(['ascending', 'descending']),
});

export type ClientSessionBrowserSort = z.infer<typeof ClientSessionBrowserSortSchema>;
export type ClientSessionBrowserSortColumnId = ClientSessionBrowserSort['columnId'];
