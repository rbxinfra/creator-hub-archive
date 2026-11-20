import type { ReactNode } from 'react';
import { recoveryFor } from './internal/requestRuntime';
import type { ContentRequest, RequestData } from './types/content';
import type { SectionRenderers } from './types/section';

/** Bind local UI to an optional outcome at the view; query declarations contain no renderers. */
export function PageRequestSection<
  Request extends ContentRequest & { readonly requirement: 'optional' },
>(props: {
  readonly request: Request;
  readonly fallback: SectionRenderers;
  readonly children: (data: RequestData<NoInfer<Request>>) => ReactNode;
}): ReactNode {
  const { request, fallback, children } = props;
  const { outcome, id } = request;

  switch (outcome.kind) {
    case 'waiting': {
      const Surface =
        outcome.reason === 'paused' || outcome.reason === 'offline'
          ? (fallback.paused ?? fallback.loading)
          : fallback.loading;
      return Surface === 'omit' ? null : <Surface requestId={id} reason={outcome.reason} />;
    }
    case 'error': {
      const Surface = fallback.error;
      return Surface === 'omit' ? null : (
        <Surface requestId={id} failures={[outcome.failure]} recovery={outcome.recovery} />
      );
    }
    case 'blocked': {
      const Surface = fallback.blocked ?? fallback.error;
      return Surface === 'omit' ? null : (
        <Surface
          requestId={id}
          failures={outcome.failures}
          recovery={recoveryFor([request], outcome.failures)}
        />
      );
    }
    case 'skipped': {
      const Surface = fallback.skipped ?? 'omit';
      return Surface === 'omit' ? null : <Surface requestId={id} reason={outcome.reason} />;
    }
    case 'success': {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- RequestData extracts this narrowed success branch from the generic handle.
      const data = outcome.data as RequestData<Request>;
      return children(data);
    }
    default:
      return outcome satisfies never;
  }
}
