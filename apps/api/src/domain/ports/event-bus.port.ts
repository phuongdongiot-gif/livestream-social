import { DomainEventName } from '../events/domain-events';

export const EVENT_BUS_PORT = Symbol('EVENT_BUS_PORT');

export interface EventBusPort {
  publish<TPayload extends object>(
    eventName: DomainEventName,
    payload: TPayload,
  ): void;
}
