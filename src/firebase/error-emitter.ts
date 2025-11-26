type EventMap = Record<string, any>;
type EventKey<T extends EventMap> = string & keyof T;
type EventReceiver<T> = (params: T) => void;

interface Emitter<T extends EventMap> {
  on<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): () => void;
  emit<K extends EventKey<T>>(eventName: K, params: T[K]): void;
}

export function createNanoEvents<T extends EventMap = any>(): Emitter<T> {
  let events: { [K in keyof T]?: EventReceiver<T[K]>[] } = {};

  return {
    on<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>) {
      events[eventName] = (events[eventName] || []).concat(fn);
      return () => {
        events[eventName] = (events[eventName] || []).filter((f) => f !== fn);
      };
    },
    emit<K extends EventKey<T>>(eventName: K, params: T[K]) {
      (events[eventName] || []).forEach((fn) => fn(params));
    },
  };
}

import { FirestorePermissionError } from './errors';

type AppEvents = {
  'permission-error': FirestorePermissionError;
};

export const errorEmitter = createNanoEvents<AppEvents>();
