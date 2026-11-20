import { useSyncExternalStore } from 'react';
import type { ComponentType, ReactNode } from 'react';
import type { AccessRequests, AllowedPageContext, ContentRequests } from '../types/content';
import type { RuntimeDefinition } from './definition';
import { Fallback } from './Fallback';
import { ActiveReporter, useVisit } from './lifecycle';
import { reduceAccess, reduceContent } from './readiness';
import { useRequestContract } from './requestContract';
import type { FeatureStageProps, RouteStageProps } from './stageTypes';

const EmptyRequests: ContentRequests = Object.freeze({});
const EmptyIds: readonly string[] = [];
const subscribeToClientSnapshot = () => () => undefined;
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;
const PageMountScope = 'page-mount';

/** Stage component types are created once with the immutable definition at module initialization. */
export function createStages<
  Scope,
  State,
  Requests extends ContentRequests,
  Access extends AccessRequests,
  PageProps,
  LayoutContext,
  PageConfig extends object,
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
) {
  type FeatureProps = FeatureStageProps<Scope, State>;
  type RouteProps = RouteStageProps<PageProps, LayoutContext>;
  const usePageScope = definition.usePageScope;
  const usePageState = definition.usePageState;
  const useAccess = definition.useAccess;
  const useRequests = definition.useRequests ?? (() => EmptyRequests);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Overloads require undefined scope when no provider is supplied.
  const unscopedContext = { scope: undefined as Scope };
  const initialAccessReadiness = {
    kind: 'waiting',
    reason: 'prerequisite',
    pendingIds: EmptyIds,
  } as const;

  function ContentStage({
    context,
    scopeKey,
    visit,
    pageState,
    fallback,
    access,
    accessIds = EmptyIds,
  }: FeatureProps & {
    readonly access: Readonly<Record<string, unknown>>;
    readonly accessIds?: readonly string[];
  }) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- AccessStage constructs only successful prerequisite values; the builder enforces exact state/request types.
    const requests = useRequests({ ...context, access, pageState } as AllowedPageContext<
      Scope,
      () => Access,
      () => State
    >);
    useRequestContract(requests, accessIds);
    const readiness = reduceContent(requests);

    const contentProps = {
      pageState,
      data: Object.fromEntries(
        Object.entries(requests).flatMap(([id, request]) =>
          request.requirement === 'required' && request.outcome.kind === 'success'
            ? [[id, request.outcome.data]]
            : [],
        ),
      ),
      optional: Object.fromEntries(
        Object.entries(requests).filter(([, request]) => request.requirement === 'optional'),
      ),
      pagination: Object.fromEntries(
        Object.entries(requests).flatMap(([id, request]) =>
          request.requirement === 'required' && request.kind === 'infinite'
            ? [[id, request.pagination]]
            : [],
        ),
      ),
    };

    const renderContent = (render: (content: typeof contentProps) => ReactNode) =>
      readiness.kind === 'ready' ? (
        render(contentProps)
      ) : (
        <Fallback
          fallback={fallback}
          pageId={definition.id}
          readiness={readiness}
          stage='content'
        />
      );
    const bodyProps = { requests, pageState, renderContent };
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Public builder overloads retain exact maps; renderContent supplies required values only after readiness.
    const Body = definition.PageBody as ComponentType<typeof bodyProps>;

    return (
      <>
        <ActiveReporter
          visit={visit}
          scopeKey={scopeKey}
          stage='content'
          readiness={readiness}
          requests={requests}
        />
        <Body {...bodyProps} />
      </>
    );
  }

  function AccessStage(props: FeatureProps) {
    if (!useAccess) {
      throw new Error('Missing access hook');
    }
    const requests = useAccess(props.context);
    useRequestContract(requests);
    const readiness = reduceAccess(requests);
    if (readiness.kind !== 'ready') {
      return (
        <>
          <ActiveReporter
            visit={props.visit}
            scopeKey={props.scopeKey}
            stage='access'
            readiness={readiness}
          />
          <Fallback
            fallback={props.fallback}
            pageId={definition.id}
            readiness={readiness}
            stage='access'
          />
        </>
      );
    }
    const access = Object.fromEntries(
      Object.entries(requests).flatMap(([id, request]) =>
        request.purpose === 'access-prerequisite' && request.outcome.kind === 'success'
          ? [[id, request.outcome.data]]
          : [],
      ),
    );
    return <ContentStage {...props} access={access} accessIds={Object.keys(requests)} />;
  }

  function ClientAccessStage(props: FeatureProps) {
    // SSR and hydration share the waiting surface; later client mounts can check access immediately.
    const activated = useSyncExternalStore(
      subscribeToClientSnapshot,
      getClientSnapshot,
      getServerSnapshot,
    );
    return activated ? (
      <AccessStage {...props} />
    ) : (
      <>
        <ActiveReporter
          visit={props.visit}
          scopeKey={props.scopeKey}
          stage='access'
          readiness={initialAccessReadiness}
        />
        <Fallback
          fallback={props.fallback}
          pageId={definition.id}
          readiness={initialAccessReadiness}
          stage='access'
        />
      </>
    );
  }

  function PublicContent(props: FeatureProps) {
    return <ContentStage {...props} access={{}} />;
  }

  const RequestStages = useAccess ? ClientAccessStage : PublicContent;

  function StateStage(props: FeatureProps) {
    if (!usePageState) {
      throw new Error('Missing state hook');
    }
    const pageState = usePageState(props.context);
    return <RequestStages {...props} pageState={pageState} />;
  }

  const FeatureStage = usePageState ? StateStage : RequestStages;

  function ScopedRoute({ pageProps, layoutContext, visit, fallback }: RouteProps) {
    if (!usePageScope) {
      throw new Error('Missing scope hook');
    }
    const result = usePageScope({ pageProps, layoutContext });
    const ScopeLoading = fallback.loading;
    if (result.kind !== 'ready') {
      return (
        <>
          <ActiveReporter
            visit={visit}
            scopeKey={undefined}
            stage='scope'
            readiness={{ kind: 'waiting', reason: 'prerequisite', pendingIds: EmptyIds }}
          />
          {result.kind === 'waiting' ? (
            <ScopeLoading pageId={definition.id} stage='scope' pendingIds={EmptyIds} />
          ) : (
            <div style={{ display: 'contents' }}>{result.content}</div>
          )}
        </>
      );
    }
    if (result.scopeKey.length === 0) {
      throw new Error('Ready scopes require an authority reset key');
    }
    return (
      <FeatureStage
        key={result.scopeKey}
        context={result.context}
        scopeKey={result.scopeKey}
        visit={visit}
        fallback={fallback}
      />
    );
  }

  return function RouteStage(props: Omit<RouteProps, 'visit'>) {
    const visit = useVisit();
    if (usePageScope) {
      return <ScopedRoute {...props} visit={visit} />;
    }
    return (
      <FeatureStage
        context={unscopedContext}
        scopeKey={PageMountScope}
        visit={visit}
        fallback={props.fallback}
      />
    );
  };
}
