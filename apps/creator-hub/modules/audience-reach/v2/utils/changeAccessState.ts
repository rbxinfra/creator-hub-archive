import { Audience } from '@modules/creations/common/audiences';

export const ChangeAccessMode = {
  Playtest: 'Playtest',
  Release: 'Release',
} as const;

export type TChangeAccessMode = (typeof ChangeAccessMode)[keyof typeof ChangeAccessMode];

export type ChangeAccessState = {
  mode: TChangeAccessMode;
  isRestricted: boolean;
};

const VALID_AUDIENCE_VALUES = new Set<number>([
  Audience.Editors,
  Audience.PlayTesters,
  Audience.Friends,
  Audience.Public,
]);

export const toAudiences = (raw: unknown): Audience[] | undefined => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const valid = raw.filter((value): value is Audience => VALID_AUDIENCE_VALUES.has(Number(value)));
  return valid.length > 0 ? valid : undefined;
};

export const getChangeAccessStateFromAudiences = (
  audiences: Audience[] | undefined,
): ChangeAccessState => {
  if (!audiences || audiences.length === 0) {
    return { mode: ChangeAccessMode.Playtest, isRestricted: true };
  }
  if (audiences.includes(Audience.Public)) {
    return { mode: ChangeAccessMode.Release, isRestricted: false };
  }
  if (audiences.includes(Audience.Friends)) {
    return { mode: ChangeAccessMode.Release, isRestricted: true };
  }
  if (audiences.includes(Audience.PlayTesters)) {
    return { mode: ChangeAccessMode.Playtest, isRestricted: false };
  }
  return { mode: ChangeAccessMode.Playtest, isRestricted: true };
};

// Editors is always kept so the patched audiences match what develop stores for
// the equivalent experience configuration page state: Private [1],
// Limited w/ playtesters [1,2], Limited w/ friends [1,3], Public [1,4].
export const getAudiencesFromChangeAccessState = ({
  mode,
  isRestricted,
}: ChangeAccessState): Audience[] => {
  if (mode === ChangeAccessMode.Playtest) {
    return isRestricted ? [Audience.Editors] : [Audience.Editors, Audience.PlayTesters];
  }
  return isRestricted ? [Audience.Editors, Audience.Friends] : [Audience.Editors, Audience.Public];
};
