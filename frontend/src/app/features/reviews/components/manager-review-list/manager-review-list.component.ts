import { Component, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { FormBuilder, Validators } from '@angular/forms';
import { ReviewAssignmentService } from '../../../../core/services/review-assignment.service';
import { FeedbackRequestService } from '../../../../core/services/feedback-request.service';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { ReviewAssignment } from '../../../../core/models/review-form.model';
import { DEMO_USERS, DemoSessionService } from '../../../../core/services/demo-session.service';
import { ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';


@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-manager-review-list',
  styleUrl: './manager-review-list.component.scss',
  templateUrl: './manager-review-list.component.html',
})
export class ManagerReviewListComponent {
  private readonly assignmentService = inject(ReviewAssignmentService);
  private readonly feedbackRequestService = inject(FeedbackRequestService);
  private readonly templateService = inject(FormTemplateService);
  private readonly session = inject(DemoSessionService);
  private readonly router = inject(Router);

  readonly assignments = signal<ReviewAssignment[]>([]);
  readonly templates = this.templateService.templates;
  readonly employees = DEMO_USERS.filter((user) => user.roles.includes('employee'));
  readonly currentUser = this.session.currentUser;

  readonly totalReviews = computed(() => this.assignments().length);
  readonly inProgressReviews = computed(
    () => this.assignments().filter((review) => review.status === 'in_progress').length,
  );
  readonly completedReviews = computed(
    () => this.assignments().filter((review) => review.status === 'completed').length,
  );
  readonly notStartedReviews = computed(
    () =>
      this.assignments().filter(
        (review) => review.status === 'draft' || review.status === 'published',
      ).length,
  );
  readonly completionPercentage = computed(() => {
    const eligible = this.assignments().filter((review) => review.status !== 'cancelled').length;
    return eligible === 0 ? 0 : Math.round((this.completedReviews() / eligible) * 100);
  });

  readonly selectedAssignmentId = signal<string | null>(null);
  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly feedbackForm = inject(FormBuilder).nonNullable.group({
    feedbackTemplateId: ['', Validators.required],
    respondentId: ['', Validators.required],
  });

  ngOnInit(): void {
    this.isLoading.set(true);

    this.templateService.loadTemplates();

    this.assignmentService
      .getAssignments()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (assignments) => {
          this.assignments.set(assignments);
        },
        error: (error) => {
          console.error('Failed to load reviews:', error);
          this.errorMessage.set('Could not load performance reviews.');
        },
      });
  }

  logout(): void {
    this.session.logout();
    void this.router.navigateByUrl('/');
  }

  requestFeedback(): void {
    const assignmentId = this.selectedAssignmentId();

    if (!assignmentId || this.feedbackForm.invalid || this.isSubmitting()) {
      this.feedbackForm.markAllAsTouched();
      return;
    }

    const { feedbackTemplateId, respondentId } = this.feedbackForm.getRawValue();

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.feedbackRequestService
      .createRequest({
        reviewAssignmentId: assignmentId,
        feedbackTemplateId,
        respondentId,
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.selectedAssignmentId.set(null);
          this.feedbackForm.reset();
          this.successMessage.set('Feedback request sent successfully.');
        },
        error: (error) => {
          console.error('Request feedback failed:', error);
          this.errorMessage.set(error.error?.error ?? 'Failed to send feedback request.');
        },
      });
  }

  openFeedback(assignmentId: string): void {
    this.feedbackForm.reset();
    this.errorMessage.set('');
    this.selectedAssignmentId.set(assignmentId);
  }

  availablePeers(assignment: ReviewAssignment) {
    return this.employees.filter((employee) => employee.id !== assignment.revieweeId);
  }

  employeeName(id: string): string {
    const user = DEMO_USERS.find((user) => user.id === id);

    return user ? `${user.firstName} ${user.lastName}` : 'Unknown employee';
  }

  displayName(): string {
    const user = this.currentUser();
    return user ? `${user.firstName} ${user.lastName}` : 'Employee';
  }
}
