// TODO: Replace Date with Temporal after https://github.rbx.com/Roblox/creator-hub/pull/13197 merges.
// https://roblox.atlassian.net/browse/DSA-6049
import { z } from 'zod';
import { ClientSessionExitReason } from './ClientSessionExitReason';
import { LogSeverity } from './LogSeverity';
import { OperatingSystem } from './OperatingSystem';
import { Platform } from './Platform';

/** Session metadata and client logs share this retention window. */
export const CLIENT_SESSION_LOG_RETENTION_DAYS = 30;

const optionalStepName = z.preprocess((value) => {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}, z.string().optional());

/** Matches `@rbx/client-universe-session-metadata-service` `FunnelProgress`. */
export const FunnelProgressSchema = z
  .object({
    funnelName: z.string(),
    step: z.int().nonnegative(),
    stepName: optionalStepName,
  })
  .transform(({ funnelName, step, stepName }) =>
    stepName === undefined ? { funnelName, step } : { funnelName, step, stepName },
  );
export type FunnelProgress = z.infer<typeof FunnelProgressSchema>;

export const ClientSessionSchema = z.object({
  id: z.string(),
  exitReason: z.enum(ClientSessionExitReason),
  os: z.enum(OperatingSystem),
  // RAM capacity is not reported by every client.
  clientDeviceRamMegabytes: z.preprocess((val) => val ?? null, z.number().nonnegative().nullable()),
  // The user ID of the player whose client the session ran on.
  playerId: z.string().nullish(),
  // Identifies the game server the session connected to.
  jobId: z.string(),
  placeId: z.string(),
  placeName: z.string().default(''),
  placeVersion: z.int().nonnegative(),
  // Not reported for every session; a blank value is the same as none.
  clientRobloxVersion: z.preprocess((value) => {
    if (typeof value !== 'string') {
      return null;
    }
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }, z.string().nullable()),
  startedTime: z.date(),
  // duration might not be available for active sessions
  durationMilliseconds: z.preprocess((val) => val ?? null, z.number().nonnegative().nullable()),
  // Missing when the session pipeline rejects every frame rate sample it receives.
  minFps: z.preprocess((val) => val ?? null, z.number().nonnegative().nullable()),
  clientUsedMemoryMegabytes: z.preprocess(
    (val) => val ?? null,
    z.number().nonnegative().nullable(),
  ),
  platform: z.enum(Platform),
  // The API marks these arrays nullable; treat missing/null as none rather than failing the session.
  customEventNames: z.preprocess((val) => val ?? [], z.array(z.string())),
  funnelProgresses: z.preprocess((val) => val ?? [], z.array(FunnelProgressSchema)),
  playerSupportRequestIds: z.preprocess((val) => val ?? [], z.array(z.string())),
  // The API omits the flag for sessions it recorded no logs for.
  hasSessionLog: z.preprocess((val) => val ?? false, z.boolean()),
  hasMicroProfiler: z.preprocess((val) => val ?? false, z.boolean()),
  hasSceneAnalysis: z.preprocess((val) => val ?? false, z.boolean()),
});
export type ClientSession = z.infer<typeof ClientSessionSchema>;

export const ClientSessionLogSchema = z.object({
  // Client-generated id (the API does not return one). Used for React keys.
  id: z.uuid().default(() => crypto.randomUUID()),
  sessionId: ClientSessionSchema.shape.id,
  severity: z.enum(LogSeverity),
  message: z.string().default(''),
  skippedCount: z.number().nonnegative().default(0),
  messageTimestampMs: z.date(),
  // TODO: stackTrace might also be structured
  // so it has clickable lines. but that part is TBD on the GSM side
  stackTrace: z.preprocess((val) => val ?? null, z.string().nullable()),
});
export type ClientSessionLog = z.infer<typeof ClientSessionLogSchema>;
