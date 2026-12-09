
import {
  Component,
  computed,
  inject,
  signal
} from '@angular/core';

import {
  CommonModule,
  registerLocaleData
} from '@angular/common';

import localeTr from '@angular/common/locales/tr';

import {
  ActivatedRoute,
  RouterLink
} from '@angular/router';

import { toSignal } from '@angular/core/rxjs-interop';

import { EventDataService } from '../../services/event-data';

registerLocaleData(localeTr);

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.css'
})
export class EventDetail {

  private readonly route = inject(ActivatedRoute);
  private readonly eventService = inject(EventDataService);

  private readonly routeParams = toSignal(
    this.route.paramMap,
    {
      initialValue: this.route.snapshot.paramMap
    }
  );

  readonly event = computed(() => {
    const id = Number(this.routeParams().get('id'));
    return this.eventService.getById(id);
  });

  readonly selectedTicketId = signal<number | null>(null);

  readonly selectedTicket = computed(() => {
    const currentEvent = this.event();

    return currentEvent?.tickets.find(
      ticket => ticket.ticket_id === this.selectedTicketId()
    );
  });

  selectTicket(ticketId: number): void {
    this.selectedTicketId.set(ticketId);
  }
}
