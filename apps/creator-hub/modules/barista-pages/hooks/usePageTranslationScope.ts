import type { PageScopeResult } from '@rbx/barista-pages';
import { useTranslation } from '@rbx/intl';

const readyScope = {
  kind: 'ready',
  context: { scope: undefined },
  scopeKey: 'translations',
} satisfies PageScopeResult<undefined>;
const waitingScope = { kind: 'waiting' } satisfies PageScopeResult<undefined>;

/** Gate page hooks on the enclosing withTranslation context. */
export default function usePageTranslationScope(): PageScopeResult<undefined> {
  const { ready } = useTranslation();
  return ready ? readyScope : waitingScope;
}
