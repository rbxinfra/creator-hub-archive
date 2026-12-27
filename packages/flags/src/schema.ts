import { z } from 'zod';

function perEnvironment<T extends z.ZodType>(valueSchema: T) {
  return z.object({
    dev: valueSchema.optional(),
    staging: valueSchema.optional(),
    prod: valueSchema.optional(),
  });
}

function nonEmptyPerEnvironment<T extends z.ZodType>(valueSchema: T) {
  return z
    .strictObject({
      dev: valueSchema.optional(),
      staging: valueSchema.optional(),
      prod: valueSchema.optional(),
    })
    .refine((environments) => Object.keys(environments).length > 0, 'Set at least one environment.')
    .meta({ minProperties: 1 });
}

const baseFilters = {
  userId: perEnvironment(z.array(z.number())).optional(),
  roleSet: perEnvironment(z.array(z.string())).optional(),
};
const contextIds = perEnvironment(z.array(z.number()));
const rolloutSeed = z
  .string()
  .regex(/^[A-Za-z0-9-]+$(?![\s\S])/)
  .optional();
const rolloutPercentages = nonEmptyPerEnvironment(z.number().int().min(0).max(100));

const metadataSchema = z.object({
  description: z.string(),
  creationDate: z.iso.date(),
});

const staticFiltersSchema = z.strictObject({ ...baseFilters });
const universeFiltersSchema = z.strictObject({ ...baseFilters, universeId: contextIds });
const groupFiltersSchema = z.strictObject({ ...baseFilters, groupId: contextIds });

const userRolloutSchema = z.strictObject({
  seed: rolloutSeed,
  userId: rolloutPercentages,
});
const universeRolloutSchema = z.strictObject({
  seed: rolloutSeed,
  universeId: rolloutPercentages,
});
const groupRolloutSchema = z.strictObject({
  seed: rolloutSeed,
  groupId: rolloutPercentages,
});

const baseFlagFields = {
  name: z.string(),
  metadata: metadataSchema,
};

function createFlagSchema<TType extends string, TValueSchema extends z.ZodType>(
  type: TType,
  valueSchema: TValueSchema,
) {
  const typedFlagFields = {
    ...baseFlagFields,
    type: z.literal(type),
    defaultValue: valueSchema,
    value: perEnvironment(valueSchema).optional(),
  };

  return z.union([
    z.object({
      ...typedFlagFields,
      filters: z.union([staticFiltersSchema, universeFiltersSchema]).optional(),
      rollout: z.union([userRolloutSchema, universeRolloutSchema]).optional(),
    }),
    z.object({
      ...typedFlagFields,
      filters: z.union([staticFiltersSchema, groupFiltersSchema]).optional(),
      rollout: z.union([userRolloutSchema, groupRolloutSchema]).optional(),
    }),
  ]);
}

const flagSchema = z.union([
  createFlagSchema('boolean', z.boolean()),
  createFlagSchema('number', z.number()),
  createFlagSchema('string', z.string()),
]);

const flagValueSchema = z.union([z.boolean(), z.number(), z.string()]);

const namespaceResponseBaseSchema = z.object({
  applicationId: z.string(),
  namespace: z.string(),
});

export const namespaceFileSchema = z.object({
  $schema: z.string().optional(),
  name: z.string(),
  owner: z.string(),
  slack: z.string(),
  slackNotificationChannel: z.string().optional(),
  flags: z.array(flagSchema),
});

export const staticNamespaceResponseSchema = namespaceResponseBaseSchema.extend({
  flags: z.record(z.string(), flagValueSchema),
});

const contextualFlagValueSchema = z
  .union([
    z.object({ universeId: z.record(z.string(), flagValueSchema) }),
    z.object({ groupId: z.record(z.string(), flagValueSchema) }),
  ])
  .transform((value) => {
    const [flagValue] =
      'universeId' in value ? Object.values(value.universeId) : Object.values(value.groupId);
    return flagValue;
  })
  .pipe(flagValueSchema);

export const contextualNamespaceResponseSchema = namespaceResponseBaseSchema.extend({
  flags: z.record(z.string(), z.union([flagValueSchema, contextualFlagValueSchema])),
});

export const overrideResponseSchema = z.object({
  isOverrideAllowed: z.boolean(),
  override: z
    .array(
      z.object({
        namespace: z.string(),
        flags: z.record(z.string(), flagValueSchema),
      }),
    )
    .optional(),
});

export type NamespaceFile = z.infer<typeof namespaceFileSchema>;
export type Flag = z.infer<typeof flagSchema>;
export type FlagType = Flag['type'];
export type Environment = 'dev' | 'staging' | 'prod';
