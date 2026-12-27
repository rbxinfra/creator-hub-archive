import { createContext, useContext } from 'react';
import type { RuntimeDefinition } from './internal/definition';
import { usePageFallbacks } from './internal/pageFallbacks';
import { createStages } from './internal/pageRuntime';
import { validateId } from './internal/requestRuntime';
import type { PageContext } from './shared';
import type { AccessRequests, AllowedPageContext, ContentRequests } from './types/content';

// The package root combines the public APIs; implementation modules keep direct internal imports.
export { BaristaPagesProvider } from './BaristaPagesProvider';
export {
  combineInputs,
  definePageInfiniteQuery,
  definePageQuery,
  inputFrom,
  PageRequestSection,
  readyInput,
  skipInput,
  usePageGate,
  usePageInfiniteQuery,
  usePageQuery,
} from './data';

export type {
  AccessData,
  AccessRequests,
  AllowedPageContext,
  ContentRequest,
  ContentRequests,
  ErrorDecision,
  FailureClass,
  HookResults,
  InputValue,
  OptionalQueryPolicy,
  PageBodyProps,
  PageContentProps,
  PageContext,
  PageDependency,
  PageErrorPolicy,
  PageGate,
  PageGateOutcome,
  PageInfiniteRequest,
  PageInput,
  PagePaginationControls,
  PageQueryBinding,
  PageQueryRequest,
  PageRequestOutcome,
  PageStateContext,
  PageStateProps,
  PageFailure,
  PermissionQueryPolicy,
  QueryPolicy,
  RefreshHealth,
  RequestData,
  RequestId,
  RequestPurpose,
  RequiredQueryPolicy,
  RequiredSkipPolicy,
  Requirement,
  RetryCapability,
  SectionFailureProps,
  SectionRenderers,
  SectionSkippedProps,
  SectionWaitingProps,
  SharedPageInfiniteQueryHook,
  SharedPageQueryHook,
  SkipReason,
  StrictGateEvaluation,
  WaitReason,
} from './data';

export type {
  PageFallbackIdentity,
  PageLoadingProps,
  PagePausedProps,
  PageErrorProps,
  PageUnavailableProps,
  PageFallbacks,
  PageLifecycleTiming,
  PageLifecycleStage,
  PageLifecycleOutcome,
  PageLifecycleState,
  PageLifecycleEvent,
  NextPageLayoutContext,
  NextGetPageLayout,
  NextLayoutPage,
  PageInitialProps,
  PageRouteContext,
  PageScopeResult,
  PagePresentation,
  PageLayoutIntegration,
} from './types/page';

import type {
  NextPageLayoutContext,
  NextGetPageLayout,
  NextLayoutPage,
  PageInitialProps,
  PageRouteContext,
  PageScopeResult,
  PagePresentation,
  PageLayoutIntegration,
} from './types/page';

type Presentation<
  Requests extends ContentRequests,
  State,
  LayoutContext,
  PageConfig extends object,
> = PagePresentation<Requests, State> & PageLayoutIntegration<LayoutContext, PageConfig>;

type BuiltPage<PageProps, LayoutContext, PageConfig extends object> = NextLayoutPage<
  PageProps,
  PageInitialProps<NoInfer<PageConfig>, PageProps>,
  LayoutContext,
  NoInfer<PageConfig>
>;

const MissingLayoutContext = Symbol('missing-layout-context');
const LayoutContextBridge = createContext<unknown>(MissingLayoutContext);

/**
 * Use as usePageState when the body needs the validated scope without additional local state.
 * Returns the current scope unchanged; scope validation and retirement remain with usePageScope.
 */
export function useIdentityPageState<Scope>({ scope }: PageContext<Scope>): Scope {
  return scope;
}

/** Unscoped definitions infer their state, access and requests only from the supplying hooks. */
export function defineBaristaPage<
  State = undefined,
  const Access extends { readonly [K in keyof Access]: AccessRequests[string] } = object,
  const Requests extends { readonly [K in keyof Requests]: ContentRequests[string] } = object,
  PageProps = Record<string, unknown>,
  LayoutContext = NextPageLayoutContext,
  const PageConfig extends object = object,
>(
  definition: Presentation<Requests, NoInfer<State>, LayoutContext, PageConfig> & {
    readonly usePageScope?: never;
    readonly usePageState?: (context: PageContext) => State;
    readonly useAccess?: (context: PageContext) => Access;
    readonly useRequests?: (
      context: AllowedPageContext<undefined, () => NoInfer<Access>, () => NoInfer<State>>,
    ) => Requests;
  },
): BuiltPage<PageProps, LayoutContext, PageConfig>;

/** Scoped definitions remount feature state and observers when the host's validated key changes. */
export function defineBaristaPage<
  Scope,
  State = undefined,
  const Access extends { readonly [K in keyof Access]: AccessRequests[string] } = object,
  const Requests extends { readonly [K in keyof Requests]: ContentRequests[string] } = object,
  PageProps = Record<string, unknown>,
  LayoutContext = NextPageLayoutContext,
  const PageConfig extends object = object,
>(
  definition: Presentation<Requests, NoInfer<State>, NoInfer<LayoutContext>, PageConfig> & {
    readonly usePageScope: (
      route: PageRouteContext<PageProps, LayoutContext>,
    ) => PageScopeResult<Scope>;
    readonly usePageState?: (context: PageContext<NoInfer<Scope>>) => State;
    readonly useAccess?: (context: PageContext<NoInfer<Scope>>) => Access;
    readonly useRequests?: (
      context: AllowedPageContext<NoInfer<Scope>, () => NoInfer<Access>, () => NoInfer<State>>,
    ) => Requests;
  },
): BuiltPage<PageProps, LayoutContext, PageConfig>;

export function defineBaristaPage<
  Scope,
  State,
  Requests extends ContentRequests,
  Access extends AccessRequests,
  PageProps = Record<string, unknown>,
  LayoutContext = NextPageLayoutContext,
  PageConfig extends object = object,
>(
  definition: RuntimeDefinition<
    Scope,
    State,
    Requests,
    Access,
    PageProps,
    LayoutContext,
    PageConfig
  >,
): NextLayoutPage<PageProps, PageInitialProps<PageConfig, PageProps>, LayoutContext, PageConfig> {
  const immutable = Object.freeze({
    ...definition,
    fallback: Object.freeze({ ...definition.fallback }),
    pageConfig: definition.pageConfig ? Object.freeze({ ...definition.pageConfig }) : undefined,
  });
  validateId(immutable.id);
  const RouteStage = createStages(immutable);

  function BaristaPage(pageProps: PageProps) {
    const fallback = usePageFallbacks(immutable.fallback);
    const bridge = useContext(LayoutContextBridge);

    if (bridge === MissingLayoutContext && immutable.usePageScope) {
      throw new Error('Render scoped pages through their attached getPageLayout callback');
    }

    // The attached callback supplies the host-declared LayoutContext through the stable bridge.
    return (
      <RouteStage
        key={immutable.id}
        pageProps={pageProps}
        fallback={fallback}
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The layout callback placed the host-declared context in this stable, type-erased React bridge.
        layoutContext={bridge as LayoutContext}
      />
    );
  }

  const getPageLayout: NextGetPageLayout<LayoutContext> = (page, layoutContext) => {
    const managed = (
      <LayoutContextBridge.Provider value={layoutContext}>{page}</LayoutContextBridge.Provider>
    );
    return immutable.getPageLayout ? immutable.getPageLayout(managed, layoutContext) : managed;
  };

  // Object.assign preserves the exact supplied page configuration; overloads retain Next initial-prop types.
  return Object.assign(BaristaPage, immutable.pageConfig, { getPageLayout }) as NextLayoutPage<
    PageProps,
    PageInitialProps<PageConfig, PageProps>,
    LayoutContext,
    PageConfig
  >;
}
