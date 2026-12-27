import type {
  GameEventDetails,
  VirtualEventsClient,
  VirtualEventDetails,
} from '@modules/clients/virtualEvents';
import virtualEventsClient from '@modules/clients/virtualEvents';

export default class EventManager {
  private eventDetailsMap: Map<string, VirtualEventDetails>;

  private gameEventDetailsMap: Map<string, GameEventDetails>;

  constructor(private client: VirtualEventsClient) {
    this.eventDetailsMap = new Map();
    this.gameEventDetailsMap = new Map();
  }

  async getEventDetails(
    eventId: string,
    shouldDataReload?: boolean,
  ): Promise<VirtualEventDetails | null> {
    if (shouldDataReload) {
      this.forgetEvent(eventId);
    }

    if (!shouldDataReload && this.eventDetailsMap.has(eventId)) {
      return this.eventDetailsMap.get(eventId) ?? null;
    }
    try {
      const detailsResponse = await this.client.getEventById(eventId);
      if (detailsResponse) {
        this.eventDetailsMap.set(eventId, detailsResponse);
      }
      return detailsResponse;
    } catch {
      console.warn(`Could not fetch event details for eventId ${eventId}`);
      return null;
    }
  }

  async getGameEventDetails(
    eventId: string,
    shouldDataReload?: boolean,
  ): Promise<GameEventDetails | null> {
    if (shouldDataReload) {
      this.forgetEvent(eventId);
    }

    if (!shouldDataReload && this.gameEventDetailsMap.has(eventId)) {
      return this.gameEventDetailsMap.get(eventId) ?? null;
    }
    try {
      const detailsResponse = await this.client.getGameEventById(eventId);
      if (detailsResponse) {
        this.gameEventDetailsMap.set(eventId, detailsResponse);
      }
      return detailsResponse;
    } catch {
      console.warn(`Could not fetch game event details for eventId ${eventId}`);
      return null;
    }
  }

  forgetEvent(eventId: string): void {
    this.eventDetailsMap.delete(eventId);
    this.gameEventDetailsMap.delete(eventId);
  }
}

export const eventManager = new EventManager(virtualEventsClient);
