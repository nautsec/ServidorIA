export interface EventBusPort {
  publish<T>(eventName: string, payload: T): void;
}
