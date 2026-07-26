import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterOutlet],
  template: `
    <nav *ngIf="auth.isLoggedIn()">
      <a class="brand" routerLink="/">Chat Admin</a>
      <div>
        <span class="user">Hi, {{ auth.displayName() || auth.email() }} &nbsp;·&nbsp; </span>
        <button class="btn btn-secondary" (click)="logout()">Logout</button>
      </div>
    </nav>
    <router-outlet></router-outlet>
  `,
})
export class AppComponent {
  constructor(public auth: AuthService, private router: Router) {}
  logout() { this.auth.logout(); this.router.navigate(['/login']); }
}
