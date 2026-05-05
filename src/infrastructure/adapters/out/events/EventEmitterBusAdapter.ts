import { EventEmitter } from "node:events";
import { EventBusPort } from "../../../../application/ports/out/EventBusPort.js";

export class EventEmitterBusAdapter implements EventBusPort {
  constructor(private readonly emitter: EventEmitter) {}

  publish<T>(eventName: string, payload: T): void {
    this.emitter.emit(eventName, payload);
  }
}
