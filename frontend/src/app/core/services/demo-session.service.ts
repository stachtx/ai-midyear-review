import { Injectable, signal } from '@angular/core';
import { UserProfile } from '../models/review-form.model';

export const DEMO_USERS: UserProfile[] = [
  {
    id: 'mock-manager-1',
    email: 'manager@midyearreview.demo',
    firstName: 'Demo',
    lastName: 'Manager',
    roles: ['manager'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'mock-employee-1',
    email: 'employee1@midyearreview.demo',
    firstName: 'Employee',
    lastName: 'One',
    roles: ['employee'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'mock-employee-2',
    email: 'employee2@midyearreview.demo',
    firstName: 'Employee',
    lastName: 'Two',
    roles: ['employee'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'mock-employee-3',
    email: 'employee3@midyearreview.demo',
    firstName: 'Employee',
    lastName: 'Three',
    roles: ['employee'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

@Injectable({ providedIn: 'root' })
export class DemoSessionService {
  private readonly _currentUser = signal<UserProfile | null>(null);

  readonly currentUser = this._currentUser.asReadonly();

  selectUser(user: UserProfile): void {
    this._currentUser.set(user);
  }

  logout(): void {
    this._currentUser.set(null);
  }
}
