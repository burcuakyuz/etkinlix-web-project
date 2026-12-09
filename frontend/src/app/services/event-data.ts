
import { Injectable } from '@angular/core';

export interface TicketOption {
  ticket_id: number;
  type: string;
  price: number;
  remaining: number;
}

export interface EventCard {
  event_id: number;
  title: string;
  description: string;
  date: string;
  city: string;
  location: string;
  category: string;
  price: number;
  image: string;
  tickets: TicketOption[];
}

@Injectable({
  providedIn: 'root'
})
export class EventDataService {

  private readonly events: EventCard[] = [
    {
      event_id: 1,
      title: 'Ankara Müzik Festivali',
      description:
        'Müzik ve eğlence dolu unutulmaz bir gece. ' +
        'Sevilen sanatçılar ve festival atmosferiyle ' +
        'müzik tutkunlarına keyifli bir deneyim sunuluyor.',
      date: '2026-12-20',
      city: 'Ankara',
      location: 'Congresium',
      category: 'Konser',
      price: 450,
      image: '/images/events/concert.jpg',
      tickets: [
        {
          ticket_id: 1,
          type: 'Standart',
          price: 450,
          remaining: 120
        },
        {
          ticket_id: 2,
          type: 'VIP',
          price: 850,
          remaining: 25
        }
      ]
    },
    {
      event_id: 2,
      title: 'İstanbul Teknoloji Zirvesi',
      description:
        'Teknoloji dünyasındaki yenilikleri keşfet. ' +
        'Sektör profesyonelleriyle bir araya gelerek ' +
        'geleceğin teknolojileri hakkında bilgi edin.',
      date: '2026-12-24',
      city: 'İstanbul',
      location: 'İstanbul Kongre Merkezi',
      category: 'Teknoloji',
      price: 600,
      image: '/images/events/concert.jpg',
      tickets: [
        {
          ticket_id: 3,
          type: 'Genel Katılım',
          price: 600,
          remaining: 80
        }
      ]
    },
    {
      event_id: 3,
      title: 'İzmir Tiyatro Günleri',
      description:
        'Sanatla dolu keyifli bir etkinlik. ' +
        'Farklı tiyatro gösterileriyle sahne sanatlarının ' +
        'büyüleyici dünyasını yakından keşfet.',
      date: '2026-12-28',
      city: 'İzmir',
      location: 'Ahmed Adnan Saygun Sanat Merkezi',
      category: 'Tiyatro',
      price: 300,
      image: '/images/events/concert.jpg',
      tickets: [
        {
          ticket_id: 4,
          type: 'Standart',
          price: 300,
          remaining: 65
        }
      ]
    },
    {
      event_id: 4,
      title: 'Ankara Kariyer Buluşmaları',
      description:
        'Sektör profesyonelleriyle bir araya gel. ' +
        'Kariyer planlaması, iş dünyası ve yeni fırsatlar ' +
        'hakkında ilham veren oturumlara katıl.',
      date: '2027-01-09',
      city: 'Ankara',
      location: 'ATO Congresium',
      category: 'Kariyer',
      price: 200,
      image: '/images/events/concert.jpg',
      tickets: [
        {
          ticket_id: 5,
          type: 'Genel Katılım',
          price: 200,
          remaining: 150
        }
      ]
    }
  ];

  getAll(): EventCard[] {
    return this.events;
  }

  getById(id: number): EventCard | undefined {
    return this.events.find(event => event.event_id === id);
  }
}
