import type { TTag } from '../core/types';
import type { TEventType } from './BaseEvent';
import TaggableEvent from './TaggableEvent';
import type { TTaggableEventParams } from './TaggableEvent';

/** Captured route attribution for metrics delivered after their page has unmounted. */
export type WebVitalsPageContext = {
  readonly path?: string;
  readonly tags: readonly TTag[];
  readonly rosId?: number;
};

export default class WebVitalsEvent extends TaggableEvent {
  eventType: TEventType = 'webvitals';

  readonly pageContext: WebVitalsPageContext | undefined;

  constructor({
    pageContext,
    ...parameters
  }: TTaggableEventParams & { pageContext?: WebVitalsPageContext }) {
    super(
      pageContext === undefined
        ? parameters
        : {
            ...parameters,
            parameters: {
              ...parameters.parameters,
              ...(pageContext.path !== undefined ? { path: pageContext.path } : {}),
            },
            tags: [
              ...(parameters.tags ?? []),
              ...pageContext.tags,
              ...(pageContext.rosId !== undefined ? [`owner: ${pageContext.rosId}` as const] : []),
            ],
          },
    );
    this.pageContext = pageContext;
  }
}
