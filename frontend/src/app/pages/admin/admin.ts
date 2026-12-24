
import {
  Component,
  computed,
  inject,
  signal,
  afterNextRender
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Auth } from '../../services/auth';

import {
  AdminService,
  AdminEvent,
  AdminCategory,
  AdminLocation,
  AdminTicket,
  EventPayload
} from '../../services/admin';

import { DecimalPipe, SlicePipe } from '@angular/common';


type Section = 'events' | 'categories' | 'locations' | 'tickets';

type ConfirmAction =
  | { kind: 'event'; event: AdminEvent }
  | { kind: 'ticket'; ticket: AdminTicket; eventId: number };

@Component({
  selector: 'app-admin',
  standalone: true,
 imports: [FormsModule, RouterLink, DecimalPipe, SlicePipe],
  templateUrl: './admin.html',
  styleUrl: './admin.css'
})
export class Admin {
  private readonly auth = inject(Auth);
  private readonly api = inject(AdminService);
  readonly user = this.auth.currentUser;
  readonly isAdmin = computed(() =>
    this.user()?.role === 'ADMIN'
  );

  readonly section = signal<Section>('events');
  readonly events = signal<AdminEvent[]>([]);
  readonly categories = signal<AdminCategory[]>([]);
  readonly locations = signal<AdminLocation[]>([]);
  readonly tickets = signal<AdminTicket[]>([]);

  readonly loading = signal(false);
  readonly loadingTickets = signal(false);
  readonly busy = signal(false);

  readonly error = signal('');
  readonly success = signal('');

  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);

  readonly confirm = signal<ConfirmAction | null>(null);

readonly eventToCancel = signal<AdminEvent | null>(null);


  readonly selectedEventId = signal<number | null>(null);
  readonly ticketEditingId = signal<number | null>(null);

  
readonly activeCount = computed(() =>
  this.events().filter(
    event => this.getDisplayStatus(event) === 'ACTIVE'
  ).length
);

readonly completedCount = computed(() =>
  this.events().filter(
    event => this.getDisplayStatus(event) === 'COMPLETED'
  ).length
);

// Etkinliğin ekranda gösterilecek durumunu belirler.
getDisplayStatus(
  event: AdminEvent
): 'ACTIVE' | 'COMPLETED' | 'CANCELLED' {

  if (event.status === 'CANCELLED') {
    return 'CANCELLED';
  }

  if (event.status === 'COMPLETED') {
    return 'COMPLETED';
  }

  const dateText = event.event_date?.slice(0, 10);

  if (!dateText) {
    return 'ACTIVE';
  }

  const [year, month, day] = dateText
    .split('-')
    .map(Number);

  if (!year || !month || !day) {
    return 'ACTIVE';
  }

  // Bitiş saati varsa onu, yoksa gün sonunu esas al.
  const timeParts = event.end_time?.slice(0, 5).split(':');

  const hour = timeParts ? Number(timeParts[0]) : 23;
  const minute = timeParts ? Number(timeParts[1]) : 59;

  const endDate = new Date(
    year,
    month - 1,
    day,
    hour,
    minute,
    timeParts ? 0 : 59
  );

  return endDate.getTime() < Date.now()
    ? 'COMPLETED'
    : 'ACTIVE';
}

  readonly selectedEvent = computed(() =>
    this.events().find(
      event => event.event_id === this.selectedEventId()
    ) ?? null
  );

  eventForm: EventPayload = this.blankEvent();
  

  categoryName = '';

  locationForm = {
    name: '',
    city: '',
    address: '',
    capacity: null as number | null,
    latitude: null as number | null,
    longitude: null as number | null
  };
  locationEditingId = signal<number | null>(null);
ticketEventSearch = '';
ticketSearchOpen = false;
newEventTicket = {
  ticket_type: 'Standart',
  price: 1,
  total_quantity: 1
};


  ticketForm = {
    ticket_type: '',
    price: 1,
    total_quantity: 1
  };

  constructor() {
    afterNextRender(() => {
      if (this.isAdmin()) {
        this.refreshAll();
      }
    });
  }

  private blankEvent(): EventPayload {
    return {
      title: '',
      description: '',
      event_date: '',
      start_time: null,
      end_time: null,
      capacity: null,
      status: 'ACTIVE',
      organizer_id: 0,
      category_id: null,
      location_id: null,
      is_outdoor: false
    };
  }

  private message(err: any, fallback: string): string {
    return err?.error?.message || fallback;
  }

  private finish(message: string): void {
    this.busy.set(false);
    this.success.set(message);
    this.error.set('');
  }

  notice(): void {
    this.error.set('');
    this.success.set('');
  }

  // Bölümler arasında geçiş
  showSection(section: Section): void {
    this.section.set(section);
    this.notice();
    this.formOpen.set(false);

    if (section === 'tickets' && this.selectedEventId()) {
      this.loadTickets(this.selectedEventId()!);
    }
  }

  refreshAll(): void {
    this.loadEvents();
    this.loadCategories();
    this.loadLocations();
  }

  // Etkinlikleri getir
  loadEvents(): void {
    this.loading.set(true);

    this.api.events().subscribe({
      next: response => {
        this.events.set(response.data ?? []);
        this.loading.set(false);
      },
      error: err => {
        this.error.set(
          this.message(err, 'Etkinlikler alınamadı.')
        );
        this.loading.set(false);
      }
    });
  }

  // Kategorileri getir
  loadCategories(): void {
    this.api.categories().subscribe({
      next: response => {
        this.categories.set(response.data ?? []);
      },
      error: err => {
        this.error.set(
          this.message(err, 'Kategoriler alınamadı.')
        );
      }
    });
  }

  // Mekânları getir
  loadLocations(): void {
    this.api.locations().subscribe({
      next: response => {
        this.locations.set(response.data ?? []);
      },
      error: err => {
        this.error.set(
          this.message(err, 'Mekânlar alınamadı.')
        );
      }
    });
  }

  // Yeni etkinlik formunu aç
  openCreate(): void {
    this.eventForm = this.blankEvent();

this.newEventTicket = {
  ticket_type: 'Standart',
  price: 1,
  total_quantity: 1
};

    this.editingId.set(null);
    this.formOpen.set(true);
    this.notice();
  }

  // Etkinliği düzenleme formuna aktar
  openEdit(event: AdminEvent): void {
    this.eventForm = {
      title: event.title,
      description: event.description ?? '',
      event_date: event.event_date?.slice(0, 10) ?? '',
      start_time: event.start_time?.slice(0, 5) ?? null,
      end_time: event.end_time?.slice(0, 5) ?? null,
      capacity: event.capacity,
      status: event.status,
      organizer_id: event.organizer_id,
      category_id: event.category_id,
      location_id: event.location_id,
      is_outdoor: !!event.is_outdoor
    };

    this.editingId.set(event.event_id);
    this.formOpen.set(true);
    this.notice();

    if (typeof window !== 'undefined') {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  }

  closeEventForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
    this.error.set('');
  }

  // Etkinlik oluştur veya güncelle
  saveEvent(): void {
    if (!this.isAdmin() || this.busy()) {
      return;
    }

    const id = this.editingId();

    const organizerId = id === null
      ? this.user()?.user_id
      : this.eventForm.organizer_id;

    if (!organizerId) {
      this.error.set('Yönetici bilgisi bulunamadı.');
      return;
    }

    if (!this.eventForm.title.trim() || !this.eventForm.event_date) {
      this.error.set('Başlık ve tarih zorunludur.');
      return;
    }

    if (
      this.eventForm.start_time &&
      this.eventForm.end_time &&
      this.eventForm.start_time >= this.eventForm.end_time
    ) {
      this.error.set(
        'Bitiş saati başlangıç saatinden sonra olmalıdır.'
      );
      return;
    }

    if (
      this.eventForm.capacity !== null &&
      (
        !Number.isInteger(this.eventForm.capacity) ||
        this.eventForm.capacity <= 0
      )
    ) {
      this.error.set('Kapasite pozitif tam sayı olmalıdır.');
      return;
    }

    const location = this.locations().find(
      item => item.location_id === this.eventForm.location_id
    );

    if (
      location?.capacity != null &&
      this.eventForm.capacity != null &&
      this.eventForm.capacity > location.capacity
    ) {
      this.error.set(
        'Etkinlik kapasitesi mekân kapasitesini aşamaz.'
      );
      return;
    }

if (id === null) {
  const ticket = this.newEventTicket;

  if (
    !this.eventForm.category_id ||
    !this.eventForm.location_id ||
    this.eventForm.capacity == null
  ) {
    this.error.set(
      'Kategori, mekân ve kapasite zorunludur.'
    );
    return;
  }

  if (
    !ticket.ticket_type.trim() ||
    !Number.isFinite(ticket.price) ||
    ticket.price <= 0 ||
    !Number.isInteger(ticket.total_quantity) ||
    ticket.total_quantity <= 0
  ) {
    this.error.set(
      'Geçerli bilet türü, fiyatı ve adedi girilmelidir.'
    );
    return;
  }

  if (ticket.total_quantity > this.eventForm.capacity) {
    this.error.set(
      'Bilet adedi etkinlik kapasitesini aşamaz.'
    );
    return;
  }
}
    const payload: EventPayload = {
      ...this.eventForm,
      title: this.eventForm.title.trim(),
      organizer_id: organizerId,
      start_time: this.eventForm.start_time || null,
      end_time: this.eventForm.end_time || null
    };

    this.busy.set(true);
    this.notice();

   
const request = id === null
  ? this.api.createEvent({
      ...payload,
      initial_ticket: {
        ticket_type: this.newEventTicket.ticket_type.trim(),
        price: this.newEventTicket.price,
        total_quantity: this.newEventTicket.total_quantity
      }
    })
  : this.api.updateEvent(id, payload);

    request.subscribe({
      next: () => {
        this.finish(
          id === null
            ? 'Etkinlik başarıyla oluşturuldu.'
            : 'Etkinlik başarıyla güncellendi.'
        );

        this.closeEventForm();
        this.loadEvents();
      },
      error: err => {
        this.busy.set(false);

        this.error.set(
          this.message(err, 'Etkinlik kaydedilemedi.')
        );
      }
    });
  }

  // Silme onay işlemleri
  askDeleteEvent(event: AdminEvent): void {
    this.notice();
    this.confirm.set({
      kind: 'event',
      event
    });
  }

  askDeleteTicket(ticket: AdminTicket): void {
    const eventId = this.selectedEventId();

    if (eventId === null) {
      return;
    }

    this.notice();

    this.confirm.set({
      kind: 'ticket',
      ticket,
      eventId
    });
  }

  cancelConfirm(): void {
    if (!this.busy()) {
      this.confirm.set(null);
    }
  }

  executeDelete(): void {
    const target = this.confirm();
    

    if (!target || this.busy() || !this.isAdmin()) {
      return;
    }
    

    this.busy.set(true);

    const request = target.kind === 'event'
      ? this.api.deleteEvent(target.event.event_id)
      : this.api.deleteTicket(
          target.eventId,
          target.ticket.ticket_id
        );

    request.subscribe({
      next: () => {
        this.finish(
          target.kind === 'event'
            ? 'Etkinlik başarıyla silindi.'
            : 'Bilet türü başarıyla silindi.'
        );

        this.confirm.set(null);
        this.loadEvents();

        if (target.kind === 'ticket') {
          this.loadTickets(target.eventId);
        }
      },
      error: err => {
        this.busy.set(false);
        this.confirm.set(null);

        this.error.set(
          this.message(err, 'Silme işlemi başarısız.')
        );
      }
    });
    
  }
  

askCancelEvent(event: AdminEvent): void {
  if (!this.isAdmin() || this.busy() || event.status !== 'ACTIVE') {
    return;
  }

  this.notice();
  this.eventToCancel.set(event);
}

closeCancelEvent(): void {
  if (this.busy()) return;

  this.eventToCancel.set(null);
}

confirmCancelEvent(): void {
  const event = this.eventToCancel();

  if (!event || this.busy() || !this.isAdmin()) {
    return;
  }

  this.busy.set(true);
  this.notice();

  this.api.cancelEvent(event.event_id).subscribe({
    next: response => {
      this.finish(
        `Etkinlik iptal edildi. ` +
        `${response.data.cancelled_registrations} katılım kaydı iptal edildi, ` +
        `${response.data.refunded_payments} test ödemesi iade edildi.`
      );

      this.eventToCancel.set(null);
      this.loadEvents();
    },
    error: err => {
      this.busy.set(false);
      this.error.set(
        this.message(err, 'Etkinlik iptal edilemedi.')
      );
    }
  });
}

  // Yeni kategori ekle
  createCategory(): void {
    const name = this.categoryName.trim();

    if (!this.isAdmin() || !name || this.busy()) {
      return;
    }

    this.busy.set(true);
    this.notice();

    this.api.createCategory(name).subscribe({
      next: () => {
        this.finish('Kategori başarıyla eklendi.');
        this.categoryName = '';
        this.loadCategories();
      },
      error: err => {
        this.busy.set(false);

        this.error.set(
          this.message(err, 'Kategori eklenemedi.')
        );
      }
    });
  }

editLocation(location: AdminLocation): void {
  this.locationEditingId.set(location.location_id);

  this.locationForm = {
    name: location.name,
    city: location.city,
    address: location.address ?? '',
    capacity: location.capacity ?? null,
    latitude: location.latitude ?? null,
    longitude: location.longitude ?? null
  };

  this.error.set('');
}

cancelLocationEdit(): void {
  this.locationEditingId.set(null);

  this.locationForm = {
    name: '',
    city: '',
    address: '',
    capacity: null,
    latitude: null,
    longitude: null
  };

  this.error.set('');
}

  // Yeni mekân ekle
  createLocation(): void {
    if (
      !this.isAdmin() ||
      !this.locationForm.name.trim() ||
      !this.locationForm.city.trim() ||
      this.busy()
    ) {
      return;
    }

    if (
      this.locationForm.capacity !== null &&
      (
        !Number.isInteger(this.locationForm.capacity) ||
        this.locationForm.capacity <= 0
      )
    ) {
      this.error.set(
        'Mekân kapasitesi pozitif tam sayı olmalıdır.'
      );
      return;
    }

    const body = {
      name: this.locationForm.name.trim(),
      city: this.locationForm.city.trim(),
      address: this.locationForm.address.trim(),
      capacity: this.locationForm.capacity,
      latitude: this.locationForm.latitude,
      longitude: this.locationForm.longitude
    };

    this.busy.set(true);
    this.notice();

    
const editingId = this.locationEditingId();

const request = editingId === null
  ? this.api.createLocation(body)
  : this.api.updateLocation(editingId, body);

request.subscribe({

      next: () => {
        this.finish(
  editingId === null
    ? 'Mekân başarıyla eklendi.'
    : 'Mekân başarıyla güncellendi.'
);

        this.locationForm = {
          name: '',
          city: '',
          address: '',
          capacity: null,
          latitude: null,
          longitude: null
        };
this.locationEditingId.set(null);
        this.loadLocations();
      },
      error: err => {
        this.busy.set(false);

        this.error.set(
          this.message(err, 'Mekân eklenemedi.')
        );
      }
    });
  }


onTicketEventSearchChange(value: string): void {
  this.ticketEventSearch = value;
  this.ticketSearchOpen = true;

  // Yazılan metin değişince eski etkinlik seçimini temizle.
  if (this.selectedEventId() !== null) {
    this.chooseTicketEvent(null);
  }
}

filteredTicketEvents(): AdminEvent[] {
  const search = this.ticketEventSearch
    .trim()
    .toLocaleLowerCase('tr-TR');

  return this.events().filter(event =>
    event.title.toLocaleLowerCase('tr-TR').includes(search)
  );
}

selectTicketEvent(event: AdminEvent): void {
  this.ticketEventSearch = event.title;
  this.ticketSearchOpen = false;
  this.chooseTicketEvent(event.event_id);
}

onTicketSearchFocusOut(event: FocusEvent): void {
  const container = event.currentTarget as HTMLElement;
  const nextFocusedElement = event.relatedTarget as Node | null;

  if (
    !nextFocusedElement ||
    !container.contains(nextFocusedElement)
  ) {
    this.ticketSearchOpen = false;
  }
}
  // Biletleri yönetilecek etkinliği seç
  chooseTicketEvent(value: string | number | null): void {
    const id = Number(value);

    this.selectedEventId.set(
      value !== null && Number.isInteger(id) && id > 0
        ? id
        : null
    );

    this.tickets.set([]);
    this.ticketEditingId.set(null);

    this.ticketForm = {
      ticket_type: '',
      price: 1,
      total_quantity: 1
    };

    const eventId = this.selectedEventId();

    if (eventId !== null) {
      this.loadTickets(eventId);
    }
  }

  // Etkinliğin biletlerini getir
  
loadTickets(eventId: number): void {
  this.loadingTickets.set(true);

  this.api.event(eventId).subscribe({
    next: response => {
      const publicTickets = response.data?.tickets ?? [];

      const mappedTickets: AdminTicket[] = publicTickets.map(ticket => ({
        ticket_id: ticket.ticket_id,
        ticket_type: ticket.type,
        price: Number(ticket.price),
        total_quantity: Number(ticket.total_quantity),
        remaining_quantity: Number(ticket.remaining)
      }));

      this.tickets.set(mappedTickets);
      this.loadingTickets.set(false);
    },
    error: err => {
      this.error.set(
        this.message(err, 'Biletler alınamadı.')
      );
      this.loadingTickets.set(false);
    }
  });
}

  // Bilet düzenleme formu
  editTicket(ticket: AdminTicket): void {
    this.ticketEditingId.set(ticket.ticket_id);

    this.ticketForm = {
      ticket_type: ticket.ticket_type,
      price: Number(ticket.price),
      total_quantity: Number(ticket.total_quantity)
    };

    this.notice();
  }

  resetTicket(): void {
    this.ticketEditingId.set(null);

    this.ticketForm = {
      ticket_type: '',
      price: 1,
      total_quantity: 1
    };
  }

  // Bilet oluştur veya güncelle
  saveTicket(): void {
    const eventId = this.selectedEventId();

    if (!this.isAdmin() || !eventId || this.busy()) {
      return;
    }

    const ticketId = this.ticketEditingId();

    if (
      ticketId === null &&
      !this.ticketForm.ticket_type.trim()
    ) {
      this.error.set('Bilet türü zorunludur.');
      return;
    }

    if (
      !Number.isFinite(this.ticketForm.price) ||   
      this.ticketForm.price <= 0 ||
      !Number.isInteger(this.ticketForm.total_quantity) ||
      this.ticketForm.total_quantity < 1
    ) {
      this.error.set(
        'Fiyat ve kontenjan değerlerini kontrol edin.'
      );
      return;
    }

    const request = ticketId === null
      ? this.api.createTicket(eventId, {
          ...this.ticketForm,
          ticket_type: this.ticketForm.ticket_type.trim()
        })
      : this.api.updateTicket(eventId, ticketId, {
          price: this.ticketForm.price,
          total_quantity: this.ticketForm.total_quantity
        });

    this.busy.set(true);
    this.notice();

    request.subscribe({
      next: () => {
        this.finish(
          ticketId === null
            ? 'Bilet türü başarıyla eklendi.'
            : 'Bilet başarıyla güncellendi.'
        );

        this.resetTicket();
        this.loadTickets(eventId);
        this.loadEvents();
      },
      error: err => {
        this.busy.set(false);

        this.error.set(
          this.message(err, 'Bilet kaydedilemedi.')
        );
      }
    });
  }
}
