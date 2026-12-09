
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home {
  auth = inject(Auth);

  cities = [
    'Sivas',
    'Ankara',
    'İstanbul',
    'İzmir',
    'Konya'
  ];

  categories = [
    { name: 'Konser', icon: '🎵' },
    { name: 'Tiyatro', icon: '🎭' },
    { name: 'Eğitim', icon: '🎓' },
    { name: 'Spor', icon: '⚽' },
    { name: 'Festival', icon: '🎉' },
    { name: 'Atölye', icon: '🎨' }
  ];
}
