import { z } from 'zod';
import { LogSeverity } from './LogSeverity';

const isUserId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

/**
 * The game server a client session ran on. Its lifetime spans the Server timeline, so only what that
 * needs is required; anything else the server reports is kept only when it is usable.
 */
export const ServerSessionSchema = z.object({
  jobId: z.string(),
  placeId: z.string().nullish(),
  createTime: z.date(),
  // Still running when null.
  terminationTime: z.preprocess((val) => val ?? null, z.date().nullable()),
  // A snapshot rather than a history: who is on the server while it runs, and who was on it last
  // once it shuts down. An ID that is not a user's is dropped rather than failing the whole server.
  playerIds: z.preprocess(
    (val) => (Array.isArray(val) ? val.filter(isUserId) : []),
    z.array(z.number()),
  ),
});
export type ServerSession = z.infer<typeof ServerSessionSchema>;

/** One frame of a server log's stack trace, as the script it ran in names it. */
const ServerLogStackFrameSchema = z
  .object({
    // The generated API client renames the `function` field, which is a reserved word.
    _function: z.string().nullish(),
    scriptPath: z.string().nullish(),
    line: z.number().int().nullish(),
    scriptUniqueId: z.string().nullish(),
    // Only a script saved to the place, rather than one created while it ran, can open in Studio.
    isDynamic: z.boolean().nullish(),
  })
  .transform(({ _function, ...frame }) => ({ ...frame, functionName: _function ?? null }));
export type ServerLogStackFrame = z.infer<typeof ServerLogStackFrameSchema>;

/** A log reported by the game server a client session ran on. */
export const ServerLogSchema = z.object({
  // Client-generated id (the API does not return one). Used for React keys.
  id: z.uuid().default(() => crypto.randomUUID()),
  // Identifies the game server that reported the log.
  jobId: z.string(),
  // The place revision the server ran, which a stack frame opens in Studio.
  universeId: z.number().int().positive().optional(),
  placeId: z.string().nullish(),
  placeVersion: z.string().nullish(),
  severity: z.enum(LogSeverity),
  message: z.string().default(''),
  messageTemplate: z.preprocess((val) => val ?? null, z.string().nullable()),
  // JSON the script attached to the log; `{}` when it attached nothing.
  context: z.preprocess((val) => val ?? null, z.string().nullable()),
  skippedCount: z.number().nonnegative().default(0),
  // How many logs the server dropped for logging too fast before this one got through.
  rateLimitedCount: z.number().nonnegative().default(0),
  messageTimestampMs: z.date(),
  stackTrace: z.preprocess((val) => val ?? null, z.string().nullable()),
  structuredStackTrace: z.preprocess((val) => val ?? [], z.array(ServerLogStackFrameSchema)),
});
export type ServerLog = z.infer<typeof ServerLogSchema>;

/** A player on the game server, named the way the users service names them. */
export const ServerPlayerSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  displayName: z.string(),
});

type NamedServerPlayer = z.infer<typeof ServerPlayerSchema>;

/** A player the users service did not return, such as a deleted account, is known by ID alone. */
export type ServerPlayer = Pick<NamedServerPlayer, 'id'> & Partial<Omit<NamedServerPlayer, 'id'>>;
