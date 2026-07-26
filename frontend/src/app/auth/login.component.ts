import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="card">
        <h2>Agent sign in</h2>
        <div class="form-row">
          <label>Email</label>
          <input type="email" [(ngModel)]="email" placeholder="agent@example.com" />
        </div>
        <div class="form-row">
          <label>Password</label>
          <input type="password" [(ngModel)]="password" />
        </div>
        <button class="btn btn-primary btn-block" (click)="login()" [disabled]="busy">
          {{ busy ? 'Signing in…' : 'Sign in' }}
        </button>
        <p *ngIf="error" class="error">{{ error }}</p>
        <p class="muted footnote">
          New agent? <a routerLink="/register">Create an account</a>
        </p>
      </div>
    </div>
  `,
})
export class LoginComponent {
  email = '';
  password = '';
  busy = false;
  error = '';

  constructor(private auth: AuthService, private router: Router) {}

  login() {
    this.error = '';
    this.busy = true;
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: e => {
        this.error = e?.error?.error || 'Login failed';
        this.busy = false;
      },
    });
  }
}
