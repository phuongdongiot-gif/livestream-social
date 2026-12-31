import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainEventName } from '../../domain/events/domain-events';
import { EventBusPort } from '../../domain/ports/event-bus.port';

@Injectable()
export class NestEventBusAdapter implements EventBusPort {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  publish<TPayload extends object>(
    eventName: DomainEventName,
    payload: TPayload,
  ): void {
    this.eventEmitter.emit(eventName, payload);
  }
}
