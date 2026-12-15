import type { SearchContent } from '@rbx/client-rights/v1';
import {
  ClaimItemDiscoveredFromEnum,
  SearchContentToJSON,
  SearchContentFromJSON,
} from '@rbx/client-rights/v1';
import { SearchSource } from './SearchEnums';

interface Match {
  searchContent: SearchContent;
  discoveredFrom: ClaimItemDiscoveredFromEnum;
  source: SearchSource;
  originalLink?: string; // Only used for expereince matches.
  id?: string; // Only used for experience matches.
}

type JsonPrimitive = string | number | boolean | null;
type JsonArray = JsonValue[];
interface JsonObject {
  [key: string]: JsonValue;
}
type JsonValue = JsonPrimitive | JsonArray | JsonObject;

function exists(json: JsonObject, key: string) {
  const value = json[key];
  return value !== null && value !== undefined;
}

export const MatchFromJSON = (json: JsonObject): Match => {
  if (json === undefined || json === null) {
    return json;
  }
  if (!exists(json, 'searchContent') || !exists(json, 'discoveredFrom')) {
    throw new Error('Match is missing required fields');
  }
  return {
    searchContent: SearchContentFromJSON(json.searchContent),
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- cart JSON from localStorage is unvalidated; unknown values keep resolving to undefined
    discoveredFrom: ClaimItemDiscoveredFromEnum[json.discoveredFrom as ClaimItemDiscoveredFromEnum],
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion, typescript/no-unsafe-enum-assignment -- cart JSON from localStorage is unvalidated; unknown values keep resolving to undefined
    source: SearchSource[json.source as SearchSource],
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- cart JSON from localStorage is unvalidated
    originalLink: exists(json, 'originalLink') ? (json.originalLink as string) : undefined,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- cart JSON from localStorage is unvalidated
    id: exists(json, 'id') ? (json.id as string) : undefined,
  };
};

export const MatchToJSON = (value: Match) => {
  if (value === undefined) {
    return undefined;
  }
  return {
    // oxlint-disable-next-line typescript/no-unsafe-assignment -- generated SearchContentToJSON is typed to return any
    searchContent: SearchContentToJSON(value.searchContent),
    discoveredFrom: value.discoveredFrom,
    originalLink: value.originalLink,
    source: value.source,
    ...(value.id ? { id: value.id } : {}),
  };
};

export default Match;
