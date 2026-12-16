import type { ReactNode } from 'react';
import getCreationsPageLayout, {
  type TGetCreationsPageLayoutContext,
} from '@modules/creations/common/implementations/getCreationsPageLayout';
import { BreakdownColorConsistencyProvider } from '../context/BreakdownColorConsistencyContext';

// Keep colors mounted across route changes without loading the configured catalog on SDUI pages.
export default function getUniverseAnalyticsShellLayout(
  page: ReactNode,
  context?: TGetCreationsPageLayoutContext,
) {
  return getCreationsPageLayout(
    <BreakdownColorConsistencyProvider>{page}</BreakdownColorConsistencyProvider>,
    context,
  );
}
