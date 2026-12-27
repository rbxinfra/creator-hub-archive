import React, {
  createContext,
  type FunctionComponent,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {
  logPublishingActionClicked,
  logPublishingDontShowAgainImpression,
  logPublishingFlowCompleted,
  logPublishingFlowExited,
  logPublishingFlowStarted,
  logPublishingOperationCompleted,
  logPublishingOperationStarted,
  logPublishingStepViewed,
  type PublishingTelemetryLogger,
  type TInviteOperationCounts,
  type TPublishingAction,
  type TPublishingDontShowAgainTreatment,
  type TPublishingEventContext,
  type TPublishingOperation,
  type TPublishingOperationStatus,
  type TPublishingStepViewedProperties,
} from './publishingEvents';
import {
  abandonPublishingWorkflow,
  completePublishingWorkflow,
  exitPublishingWorkflow,
  startPublishingWorkflow,
  stepPublishingWorkflow,
} from './publishingWorkflow';

type TQueuedEvent = (logger: PublishingTelemetryLogger, context: TPublishingEventContext) => void;

type TPublishingTelemetry = {
  logFlowStarted: VoidFunction;
  logStepViewed: (properties: TPublishingStepViewedProperties) => void;
  logDontShowAgainImpression: (treatment: TPublishingDontShowAgainTreatment) => void;
  logActionClicked: (action: TPublishingAction, checked?: boolean) => void;
  logOperationStarted: (operation: TPublishingOperation) => void;
  logOperationCompleted: (
    operation: TPublishingOperation,
    duration: number,
    status: TPublishingOperationStatus,
    inviteCounts?: TInviteOperationCounts,
  ) => void;
  logFlowExited: VoidFunction;
  logFlowCompleted: VoidFunction;
  /** Abandons the publishing workflow, if it's running. It has no legacy event. */
  abandonWorkflow: VoidFunction;
};

const PublishingTelemetryContext = createContext<TPublishingTelemetry | undefined>(undefined);

type TPublishingTelemetryProviderProps = PropsWithChildren<{
  logger: PublishingTelemetryLogger;
  eventContext: TPublishingEventContext | undefined;
}>;

export const PublishingTelemetryProvider: FunctionComponent<TPublishingTelemetryProviderProps> = ({
  logger,
  eventContext,
  children,
}) => {
  const loggerRef = useRef(logger);
  const eventContextRef = useRef(eventContext);
  const queuedEventsRef = useRef<TQueuedEvent[]>([]);
  const hasLoggedEventRef = useRef(false);

  useEffect(() => {
    loggerRef.current = logger;
  }, [logger]);

  useEffect(() => {
    if (eventContext === undefined || hasLoggedEventRef.current) {
      return;
    }

    if (eventContextRef.current !== undefined) {
      eventContextRef.current = eventContext;
      return;
    }

    eventContextRef.current = eventContext;
    hasLoggedEventRef.current = queuedEventsRef.current.length > 0;
    queuedEventsRef.current.forEach((event) => event(loggerRef.current, eventContext));
    queuedEventsRef.current = [];
  }, [eventContext]);

  const logOrQueue = useCallback((event: TQueuedEvent) => {
    const resolvedEventContext = eventContextRef.current;
    if (resolvedEventContext === undefined) {
      queuedEventsRef.current.push(event);
      return;
    }
    hasLoggedEventRef.current = true;
    event(loggerRef.current, resolvedEventContext);
  }, []);

  const value = useMemo<TPublishingTelemetry>(
    () => ({
      logFlowStarted: () =>
        logOrQueue((client, context) => {
          logPublishingFlowStarted(client, context);
          startPublishingWorkflow(client, context);
        }),
      logStepViewed: (properties) =>
        logOrQueue((client, context) => {
          logPublishingStepViewed(client, context, properties);
          stepPublishingWorkflow(client, properties);
        }),
      logDontShowAgainImpression: (treatment) =>
        logOrQueue((client, context) =>
          logPublishingDontShowAgainImpression(client, context, treatment),
        ),
      logActionClicked: (action, checked) =>
        logOrQueue((client, context) =>
          logPublishingActionClicked(client, context, action, checked),
        ),
      logOperationStarted: (operation) =>
        logOrQueue((client, context) => logPublishingOperationStarted(client, context, operation)),
      logOperationCompleted: (operation, duration, status, inviteCounts) =>
        logOrQueue((client, context) =>
          logPublishingOperationCompleted(
            client,
            context,
            operation,
            duration,
            status,
            inviteCounts,
          ),
        ),
      logFlowExited: () =>
        logOrQueue((client, context) => {
          logPublishingFlowExited(client, context);
          exitPublishingWorkflow(client);
        }),
      logFlowCompleted: () =>
        logOrQueue((client, context) => {
          logPublishingFlowCompleted(client, context);
          completePublishingWorkflow(client);
        }),
      abandonWorkflow: () => logOrQueue((client) => abandonPublishingWorkflow(client)),
    }),
    [logOrQueue],
  );

  return (
    <PublishingTelemetryContext.Provider value={value}>
      {children}
    </PublishingTelemetryContext.Provider>
  );
};

export const usePublishingTelemetry = (): TPublishingTelemetry => {
  const telemetry = useContext(PublishingTelemetryContext);
  if (telemetry === undefined) {
    throw new Error('usePublishingTelemetry must be used within PublishingTelemetryProvider.');
  }
  return telemetry;
};
