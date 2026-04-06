import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

const BASE = 'http://localhost:8080';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _token = new BehaviorSubject<string | null>(localStorage.getItem('jwtToken'));
  private _user  = new BehaviorSubject<string | null>(localStorage.getItem('currentUser'));

  token$    = this._token.asObservable();
  user$     = this._user.asObservable();
  isLoggedIn$ = new BehaviorSubject<boolean>(!!localStorage.getItem('jwtToken'));

  constructor(private http: HttpClient) {}

  getToken() { return this._token.value; }
  getUser()  { return this._user.value; }

  login(username: string, password: string): Observable<string> {
    return this.http.post(BASE + '/auth/login', { username, password }, { responseType: 'text' }).pipe(
      tap(token => this.saveSession(token, username))
    );
  }

  signup(username: string, password: string): Observable<string> {
    return this.http.post(BASE + '/auth/signup', { username, password }, { responseType: 'text' });
  }

  saveSession(token: string, username: string) {
    localStorage.setItem('jwtToken', token);
    localStorage.setItem('currentUser', username);
    this._token.next(token);
    this._user.next(username);
    this.isLoggedIn$.next(true);
  }

  logout() {
    localStorage.removeItem('jwtToken');
    localStorage.removeItem('currentUser');
    this._token.next(null);
    this._user.next(null);
    this.isLoggedIn$.next(false);
  }

  handleGoogleCallback() {
    const params   = new URLSearchParams(window.location.search);
    const token    = params.get('token');
    const username = params.get('username');
    if (token && username) {
      this.saveSession(token, decodeURIComponent(username));
      window.history.replaceState({}, document.title, window.location.pathname);
      return true;
    }
    return false;
  }
}
