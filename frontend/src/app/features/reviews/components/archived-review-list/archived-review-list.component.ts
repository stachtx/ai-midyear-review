import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ReviewAssignment } from '../../../../core/models/review-form.model';
import { DEMO_USERS, DemoSessionService } from '../../../../core/services/demo-session.service';

@Component({
  selector: 'app-archived-review-list',
  imports: [RouterLink],
  templateUrl: './archived-review-list.component.html',
  styleUrl: './archived-review-list.component.scss',
})
export class ArchivedReviewListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly session = inject(DemoSessionService);
  private readonly apiUrl = 'http://localhost:3001';

  readonly assignments = signal<ReviewAssignment[]>([]);
  readonly isLoading = signal(false);
  readonly restoringId = signal<string | null>(null);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly currentUser = this.session.currentUser;

  readonly archivedReviews = computed(() =>
    this.assignments()
      .filter(item => !!item.archivedAt && item.managerId === this.currentUser()?.id)
      .sort((a, b) => (b.archivedAt ?? '').localeCompare(a.archivedAt ?? '')),
  );

  ngOnInit(): void {
    if (!this.currentUser()?.roles.includes('manager')) {
      this.errorMessage.set('Select a Manager profile to view archived reviews.');
      return;
    }
    this.isLoading.set(true);
    this.http.get<ReviewAssignment[]>(`${this.apiUrl}/review-assignments`)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: items => this.assignments.set(items),
        error: error => {
          console.error('Failed to load archived reviews:', error);
          this.errorMessage.set('Could not load archived reviews.');
        },
      });
  }

  employeeName(id: string): string {
    const user = DEMO_USERS.find(item => item.id === id);
    return user ? `${user.firstName} ${user.lastName}` : 'Unknown employee';
  }

  restoreReview(assignment: ReviewAssignment): void {
    if (this.restoringId() || !assignment.archivedAt) return;
    this.restoringId.set(assignment.id);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.http.patch<ReviewAssignment>(
      `${this.apiUrl}/review-assignments/${assignment.id}`,
      { archived: false },
    ).pipe(finalize(() => this.restoringId.set(null))).subscribe({
      next: updated => {
        this.assignments.update(items => items.map(item => item.id === updated.id ? updated : item));
        this.successMessage.set(`Review for ${this.employeeName(assignment.revieweeId)} restored.`);
      },
      error: error => {
        console.error('Failed to restore review:', error);
        this.errorMessage.set(error.error?.error ?? 'Could not restore review.');
      },
    });
  }
}
