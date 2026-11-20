import { z } from 'zod';

const SessionFilterNumericRangeBoundsSchema = z.object({
  min: z.number().optional(),
  max: z.number().optional(),
});

export type SessionFilterNumericRange = z.input<typeof SessionFilterNumericRangeBoundsSchema>;

/** Compacts empty ranges without changing bounds while the creator is editing. */
export const SessionFilterNumericRangeSchema =
  SessionFilterNumericRangeBoundsSchema.optional().transform((range) => {
    if (range?.min === undefined && range?.max === undefined) {
      return undefined;
    }
    if (range.min === undefined) {
      return { max: range.max };
    }
    if (range.max === undefined) {
      return { min: range.min };
    }
    return range;
  });

export const NormalizedSessionFilterNumericRangeSchema = SessionFilterNumericRangeSchema.transform(
  (range) =>
    range?.min != null && range.max != null && range.min > range.max
      ? { min: range.max, max: range.min }
      : range,
).refine(
  (range) => range == null || range.min == null || range.max == null || range.max >= range.min,
  {
    message: 'Session query range max must not be less than min',
    path: ['max'],
  },
);

/** RHF must receive concrete empty values because `undefined` restores prior defaults. */
export const EMPTY_SESSION_FILTER_NUMERIC_RANGE: SessionFilterNumericRange = {};

/** Treats `[]` as omitted, so an unset multi-select drops out of the query instead of matching nothing. */
export const optionalArray = <Item extends z.ZodType>(itemSchema: Item) =>
  z
    .array(itemSchema)
    .optional()
    .transform((values) => (values !== undefined && values.length > 0 ? values : undefined));

/** A single-select stores one value. Extra URL values are ignored. */
export const optionalSingle = <Item extends z.ZodType>(itemSchema: Item) =>
  z
    .array(itemSchema)
    .optional()
    .transform((values) => {
      const first = values?.[0];
      return first === undefined ? undefined : [first];
    });

/** Drops unset keys so the request body only carries filters the creator actually chose. */
export const omitUndefined = <Fields extends Record<string, unknown>>(
  fields: Fields,
): Partial<Fields> => {
  const definedFields: Partial<Fields> = {};
  for (const key in fields) {
    if (Object.hasOwn(fields, key) && fields[key] !== undefined) {
      definedFields[key] = fields[key];
    }
  }
  return definedFields;
};

export const scaleRange = (range: SessionFilterNumericRange | undefined, factor: number) =>
  range === undefined
    ? undefined
    : omitUndefined({
        min: range.min === undefined ? undefined : range.min * factor,
        max: range.max === undefined ? undefined : range.max * factor,
      });
