import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { EVENT_BUS_PORT } from '../../domain/ports/event-bus.port';
import { NestEventBusAdapter } from './nest-event-bus.adapter';

@Global()
@Module({
  imports: [
    EventEmitterModule.forRoot({
      wildcard: true,
      delimiter: '.',
      newListener: false,
      removeListener: false,
      maxListeners: 20,
    }),
  ],
  providers: [
    NestEventBusAdapter,
    {
      provide: EVENT_BUS_PORT,
      useExisting: NestEventBusAdapter,
    },
  ],
  exports: [EVENT_BUS_PORT],
})
export class EventsModule {}
