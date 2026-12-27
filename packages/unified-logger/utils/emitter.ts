type TCallback<Event = unknown, TArgs extends unknown[] = []> = (
  event: Event,
  ...args: TArgs
) => void;

// Each event name keeps its own callback type, so no cast is needed to store them.
type EventCallbacks<Events> = {
  [TEventName in keyof Events]?: TCallback<Events[TEventName], unknown[]>[];
};

export default function emitter<
  Events extends Record<string, unknown> = Record<string, unknown>,
>() {
  const all: EventCallbacks<Events> = {};

  return {
    on<TEventName extends keyof Events>(type: TEventName, callback: TCallback<Events[TEventName]>) {
      const callbacks = all[type];
      if (callbacks) {
        callbacks.push(callback);
      } else {
        all[type] = [callback];
      }
    },

    off<TEventName extends keyof Events>(
      type: TEventName,
      callback: TCallback<Events[TEventName]>,
    ) {
      const callbacks = all[type];
      if (callbacks) {
        all[type] = callbacks.filter((fn) => fn !== callback);
      }
    },

    emit<TEventName extends keyof Events>(
      type: TEventName,
      event: Events[TEventName],
      ...args: unknown[]
    ) {
      (all[type] ?? []).forEach((callback) => {
        callback(event, ...args);
      });
    },
  };
}
