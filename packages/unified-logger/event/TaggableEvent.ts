import type { TTag } from '../core/types';
import type { TBaseEventParams, TFieldName, TFieldValue } from './BaseEvent';
import BaseEvent from './BaseEvent';

export type TTaggableEventParams = TBaseEventParams & { tags?: TTag[] };
export default class TaggableEvent extends BaseEvent {
  // Downstream rollups count one row per tag, so a tag must appear at most once per event.
  private tags: Set<TTag>;

  constructor({
    product,
    url,
    eventName,
    parameters,
    source,
    tags,
    sessionId,
  }: TTaggableEventParams) {
    super({ product, url, eventName, parameters, source, sessionId });
    this.tags = new Set(tags);
  }

  toLogEventObject(): Record<TFieldName, TFieldValue> {
    return {
      ...super.toLogEventObject(),
      tags: this.tags.size > 0 ? Array.from(this.tags).join(',') : undefined,
    };
  }

  addTag(tag: TTag): void {
    this.tags.add(tag);
  }
}
