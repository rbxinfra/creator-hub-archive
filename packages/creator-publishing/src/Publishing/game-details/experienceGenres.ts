export const EXPERIENCE_GENRES = [
  'action',
  'adventure',
  'education',
  'entertainment',
  'obby_and_platformer',
  'party_and_casual',
  'puzzle',
  'rpg',
  'roleplay_and_avatar_sim',
  'shooter',
  'shopping',
  'simulation',
  'social',
  'sports_and_racing',
  'strategy',
  'survival',
  'utility_and_other',
] as const;

export type TExperienceGenre = (typeof EXPERIENCE_GENRES)[number];

const EXPERIENCE_SUBGENRES_BY_GENRE = {
  action: ['battlegrounds_and_fighting', 'music_and_rhythm', 'open_world_action'],
  adventure: ['exploration', 'scavenger_hunt', 'story'],
  education: [],
  entertainment: ['music_and_audio', 'showcase_and_hub', 'video'],
  obby_and_platformer: ['classic_obby', 'runner', 'tower_obby'],
  party_and_casual: ['childhood_game', 'coloring_and_drawing', 'minigame', 'quiz'],
  puzzle: ['escape_room', 'match_and_merge', 'word'],
  rpg: ['action_rpg', 'open_world_and_survival_rpg', 'turn_based_rpg'],
  roleplay_and_avatar_sim: ['animal_sim', 'dress_up', 'life', 'morph_roleplay', 'pet_care'],
  shooter: ['battle_royale_shooter', 'deathmatch_shooter', 'pve_shooter'],
  shopping: ['avatar_shopping'],
  simulation: ['idle', 'incremental_simulator', 'physics_sim', 'sandbox', 'tycoon', 'vehicle_sim'],
  social: [],
  sports_and_racing: ['racing', 'sports'],
  strategy: ['board_and_card_games', 'tower_defense'],
  survival: ['one_vs_all', 'escape'],
  utility_and_other: [],
} as const satisfies Record<TExperienceGenre, readonly string[]>;

export type TExperienceSubgenre = (typeof EXPERIENCE_SUBGENRES_BY_GENRE)[TExperienceGenre][number];

const ExperienceGenreSet: ReadonlySet<string> = new Set(EXPERIENCE_GENRES);

const ExperienceSubgenreSet: ReadonlySet<string> = new Set(
  Object.values(EXPERIENCE_SUBGENRES_BY_GENRE).flat(),
);

const NoSubgenres: readonly TExperienceSubgenre[] = [];
const OtherGenrePrefix = 'other_';

const ExperienceGenreBySubgenre: ReadonlyMap<TExperienceSubgenre, TExperienceGenre> = new Map(
  EXPERIENCE_GENRES.flatMap((genre) =>
    EXPERIENCE_SUBGENRES_BY_GENRE[genre].map((subgenre) => [subgenre, genre]),
  ),
);

export function isExperienceGenre(value: string): value is TExperienceGenre {
  return ExperienceGenreSet.has(value);
}

export function isExperienceSubgenre(value: string): value is TExperienceSubgenre {
  return ExperienceSubgenreSet.has(value);
}

export function getExperienceSubgenres(genre?: string): readonly TExperienceSubgenre[] {
  if (genre === undefined || !isExperienceGenre(genre)) {
    return NoSubgenres;
  }
  return EXPERIENCE_SUBGENRES_BY_GENRE[genre];
}

export function getExperienceGenreSelection(value?: string): {
  genre?: TExperienceGenre;
  subgenre?: TExperienceSubgenre;
} {
  if (value === undefined || value === 'na') {
    return {};
  }
  if (isExperienceGenre(value)) {
    return { genre: value };
  }
  if (isExperienceSubgenre(value)) {
    return { genre: ExperienceGenreBySubgenre.get(value), subgenre: value };
  }
  if (value.startsWith(OtherGenrePrefix)) {
    const genre = value.slice(OtherGenrePrefix.length);
    return isExperienceGenre(genre) ? { genre } : {};
  }
  return {};
}

export function getExperienceGenreValue(
  genre?: TExperienceGenre,
  subgenre?: TExperienceSubgenre,
): string {
  if (genre === undefined) {
    return 'na';
  }
  if (subgenre !== undefined && ExperienceGenreBySubgenre.get(subgenre) === genre) {
    return subgenre;
  }
  return getExperienceSubgenres(genre).length > 0 ? `${OtherGenrePrefix}${genre}` : genre;
}

export function getExperienceGenreTranslationKey(
  genre: TExperienceGenre | TExperienceSubgenre,
): string {
  const camelCase = genre.replaceAll(/_([a-z])/g, (group) => group.toUpperCase().replace('_', ''));
  return `Label.${camelCase[0].toUpperCase()}${camelCase.slice(1)}`;
}
