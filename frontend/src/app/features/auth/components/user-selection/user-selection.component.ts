import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { UserProfile } from '../../../../core/models/review-form.model';
import { DEMO_USERS, DemoSessionService } from '../../../../core/services/demo-session.service';

@Component({
  imports: [],
  selector: 'app-user-selection',
  styleUrl: './user-selection.component.scss',
  templateUrl: './user-selection.component.html',
})
export class UserSelectionComponent {
  private readonly session = inject(DemoSessionService);
  private readonly router = inject(Router);

  readonly users = DEMO_USERS;

  selectUser(user: UserProfile): void {
    this.session.selectUser(user);

    if (user.roles.includes('manager')) {
      void this.router.navigate(['/manager/reviews']);
    } else {
      void this.router.navigate(['/employee']);
    }
  }
}
