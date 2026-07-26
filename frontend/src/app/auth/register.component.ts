import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="card">
        <h2>Create agent account</h2>
        <div class="form-row">
          <label>Your name (shown to visitors)</label>
          <input [(ngModel)]="displayName" placeholder="Sri" />
        </div>
        <div class="form-row">
          <label>Email</label>
          <input type="email" [(ngModel)]="email" />
        </div>
        <div class="form-row">
          <label>Password</label>
          <input type="password" [(ngModel)]="password" placeholder="At least 6 characters" />
        </div>
        <button class="btn btn-primary btn-block" (click)="register()" [disabled]="busy">
          {{ busy ? 'Creating…' : 'Create account' }}
        </button>
        <p *ngIf="error" class="error">{{ error }}</p>
        <p class="muted footnote">
          Already have an account? <a routerLink="/login">Sign in</a>
        </p>
      </div>
    </div>
  `,
})
export class RegisterComponent {
  email = '';
  password = '';
  displayName = '';
  busy = false;
  error = '';

  constructor(private auth: AuthService, private router: Router) {}

  register() {
    this.error = '';
    this.busy = true;
    this.auth.register(this.email, this.password, this.displayName).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: e => {
        this.error = e?.error?.error || e?.error?.errors?.[0] || 'Registration failed';
        this.busy = false;
      },
    });
  }
}
