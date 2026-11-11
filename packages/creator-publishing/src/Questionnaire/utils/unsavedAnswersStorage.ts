import type { ValidatedAnswer } from '../interfaces/types';

const STORAGE_KEY_PREFIX = 'creator-hub:questionnaire-unsaved-answers';

export interface UnsavedAnswers {
  answers: ValidatedAnswer[];
  /** The server's answers when the save failed; newer ones mean the creator answered elsewhere. */
  serverAnswers: ValidatedAnswer[];
}

/** Includes the creator, so another account on this device never restores their answers. */
export interface UnsavedAnswersKey {
  userId: number;
  universeId: number;
  questionnaireId: string;
}

const getStorageKey = ({ userId, universeId, questionnaireId }: UnsavedAnswersKey): string =>
  `${STORAGE_KEY_PREFIX}:${userId}:${universeId}:${questionnaireId}`;

const isValidatedAnswer = (value: unknown): value is ValidatedAnswer =>
  typeof value === 'object' &&
  value !== null &&
  'questionId' in value &&
  typeof value.questionId === 'string' &&
  'value' in value &&
  typeof value.value === 'string';

const isAnswerList = (value: unknown): value is ValidatedAnswer[] =>
  Array.isArray(value) && value.every(isValidatedAnswer);

const isUnsavedAnswers = (value: unknown): value is UnsavedAnswers =>
  typeof value === 'object' &&
  value !== null &&
  'answers' in value &&
  isAnswerList(value.answers) &&
  'serverAnswers' in value &&
  isAnswerList(value.serverAnswers);

// The server may return answers in another order.
const toComparable = (answers: ValidatedAnswer[]): string =>
  JSON.stringify(
    answers
      .map(({ questionId, value }) => ({ questionId, value }))
      .sort((a, b) => a.questionId.localeCompare(b.questionId)),
  );

/** Keeps answers a save couldn't send, so they survive a reload; `null` clears them once it lands. */
export const storeUnsavedAnswers = (
  key: UnsavedAnswersKey,
  unsaved: UnsavedAnswers | null,
): void => {
  const storageKey = getStorageKey(key);
  try {
    if (unsaved) {
      window.localStorage.setItem(storageKey, JSON.stringify(unsaved));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // Storage can be unavailable in restricted contexts; the answers stay in memory.
  }
};

/** Drops every creator's copies kept for the universe, for when its drafts are replaced. */
export const clearUnsavedAnswers = (universeId: number): void => {
  const prefix = `${STORAGE_KEY_PREFIX}:`;
  // Keys are `<prefix>:<userId>:<universeId>:<questionnaireId>`.
  const isUniverseKey = (key: string | null): key is string =>
    key?.startsWith(prefix) === true &&
    key.slice(prefix.length).split(':')[1] === String(universeId);
  try {
    Array.from({ length: window.localStorage.length }, (_, index) => window.localStorage.key(index))
      .filter(isUniverseKey)
      .forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Unavailable storage keeps nothing to clear.
  }
};

/** The answers a failed save left on this device, unless the server's have changed since. */
export const readUnsavedAnswers = (
  key: UnsavedAnswersKey,
  serverAnswers: ValidatedAnswer[],
): ValidatedAnswer[] | null => {
  let unsaved: unknown = null;
  try {
    const stored = window.localStorage.getItem(getStorageKey(key));
    unsaved = stored === null ? null : JSON.parse(stored);
  } catch {
    // Unreadable or unavailable storage holds nothing to restore.
  }
  if (!isUnsavedAnswers(unsaved)) {
    return null;
  }
  if (toComparable(unsaved.serverAnswers) !== toComparable(serverAnswers)) {
    storeUnsavedAnswers(key, null);
    return null;
  }
  return unsaved.answers;
};
