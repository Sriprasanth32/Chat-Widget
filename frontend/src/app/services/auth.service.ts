import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../shared/environment';

export interface AuthResponse {
  token: string;
  email: string;
  displayName: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly base = `${environment.apiBaseUrl}/api/auth`;

  email = signal<string>(localStorage.getItem('email') || '');
  displayName = signal<string>(localStorage.getItem('displayName') || '');

  constructor(private http: HttpClient) {}

  isLoggedIn(): boolean { return !!localStorage.getItem('token'); }
  getToken(): string | null { return localStorage.getItem('token'); }

  register(email: string, password: string, displayName: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/register`, { email, password, displayName })
      .pipe(tap(r => this.store(r)));
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/login`, { email, password })
      .pipe(tap(r => this.store(r)));
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('email');
    localStorage.removeItem('displayName');
    this.email.set('');
    this.displayName.set('');
  }

  private store(r: AuthResponse) {
    localStorage.setItem('token', r.token);
    localStorage.setItem('email', r.email);
    localStorage.setItem('displayName', r.displayName);
    this.email.set(r.email);
    this.displayName.set(r.displayName);
  }
}
