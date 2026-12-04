import { Component, computed, inject, signal } from '@angular/core';
import { finalize, forkJoin } from 'rxjs';
import { FormBuilder, Validators } from '@angular/forms';
import { ReviewAssignmentService } from '../../../../core/services/review-assignment.service';
import { FeedbackRequestService } from '../../../../core/services/feedback-request.service';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { FeedbackRequest, ReviewAssignment, ReviewResponse } from '../../../../core/models/review-form.model';
import { HttpClient } from '@angular/common/http';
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

  private readonly http = inject(HttpClient);
  readonly currentYear = new Date().getFullYear();
  readonly managerResponses = signal<ReviewResponse[]>([]);
  readonly feedbackRequests = signal<FeedbackRequest[]>([]);


  readonly activeAssignments = computed(() =>
    this.assignments().filter(assignment => !assignment.archivedAt),
  );

  readonly archivedCount = computed(() =>
    this.assignments().filter(assignment => !!assignment.archivedAt).length,
  );

  readonly yearAssignments = computed(() =>
    this.assignments().filter((review) =>
      review.managerId === this.currentUser()?.id &&
      review.createdAt.slice(0, 4) === String(this.currentYear),
    ),
  );

  readonly employeeReviewStates = computed(() =>
    this.employees.map((employee) => {
      const assignment = this.yearAssignments()
        .filter((review) => review.revieweeId === employee.id && review.status !== 'cancelled')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      const state: 'completed' | 'in_progress' | 'unassigned' = !assignment || assignment.status === 'draft'
        ? 'unassigned'
        : assignment.status === 'completed'
          ? 'completed'
          : 'in_progress';
      return { employee, state, assignment };
    }),
  );

  readonly totalEmployees = computed(() => this.employees.length);
  readonly completedReviews = computed(() => this.employeeReviewStates().filter((item) => item.state === 'completed').length);
  readonly inProgressReviews = computed(() => this.employeeReviewStates().filter((item) => item.state === 'in_progress').length);
  readonly unassignedEmployees = computed(() => this.employeeReviewStates().filter((item) => item.state === 'unassigned').length);
  readonly completionPercentage = computed(() =>
    this.totalEmployees() === 0 ? 0 : Math.round(100 * this.completedReviews() / this.totalEmployees()),
  );
  readonly inProgressPercentage = computed(() =>
    this.totalEmployees() === 0 ? 0 : Math.round(100 * this.inProgressReviews() / this.totalEmployees()),
  );
  readonly unassignedPercentage = computed(() =>
    this.totalEmployees() === 0 ? 0 : Math.round(100 * this.unassignedEmployees() / this.totalEmployees()),
  );

  managerResponse(assignmentId: string): ReviewResponse | undefined {
    return this.managerResponses().find((response) =>
      response.reviewAssignmentId === assignmentId && response.respondentRole === 'manager',
    );
  }

  canFillManagerReview(assignment: ReviewAssignment): boolean {
    return assignment.managerId === this.currentUser()?.id &&
      (assignment.status === 'published' || assignment.status === 'in_progress') &&
      this.managerResponse(assignment.id)?.status !== 'submitted';
  }

  readonly selectedAssignmentId = signal<string | null>(null);
  readonly confirmCancellationId = signal<string | null>(null);
  readonly confirmArchiveId = signal<string | null>(null);
  readonly archivingAssignmentId = signal<string | null>(null);

  canArchiveReview(assignment: ReviewAssignment): boolean {
    return assignment.managerId === this.currentUser()?.id &&
      !assignment.archivedAt &&
      (assignment.status === 'completed' || assignment.status === 'cancelled');
  }

  askArchiveReview(assignment: ReviewAssignment): void {
    if (!this.canArchiveReview(assignment) || this.archivingAssignmentId()) return;
    this.errorMessage.set('');
    this.confirmCancellationId.set(null);
    this.selectedAssignmentId.set(null);
    this.confirmArchiveId.set(assignment.id);
  }

  archiveReview(assignment: ReviewAssignment): void {
    if (!this.canArchiveReview(assignment) ||
        this.confirmArchiveId() !== assignment.id ||
        this.archivingAssignmentId()) return;

    this.archivingAssignmentId.set(assignment.id);
    this.errorMessage.set('');
    this.http.patch<ReviewAssignment>(
      `http://localhost:3001/review-assignments/${assignment.id}`,
      { archived: true },
    ).pipe(finalize(() => this.archivingAssignmentId.set(null))).subscribe({
      next: updated => {
        this.assignments.update(items =>
          items.map(item => item.id === updated.id ? updated : item),
        );
        this.confirmArchiveId.set(null);
        this.successMessage.set(`Review for ${this.employeeName(assignment.revieweeId)} archived.`);
      },
      error: error => {
        console.error('Failed to archive review:', error);
        this.errorMessage.set(error.error?.error ?? 'Could not archive this review.');
      },
    });
  }

  readonly cancellingAssignmentId = signal<string | null>(null);

  canCancelReview(assignment: ReviewAssignment): boolean {
    return assignment.managerId === this.currentUser()?.id &&
      assignment.status !== 'cancelled' &&
      assignment.status !== 'completed';
  }

  askCancelReview(assignment: ReviewAssignment): void {
    if (!this.canCancelReview(assignment) || this.cancellingAssignmentId()) return;
    this.errorMessage.set('');
    this.successMessage.set('');
    this.selectedAssignmentId.set(null);
    this.confirmCancellationId.set(assignment.id);
  }

  cancelReview(assignment: ReviewAssignment): void {
    if (!this.canCancelReview(assignment) ||
        this.confirmCancellationId() !== assignment.id ||
        this.cancellingAssignmentId()) return;

    this.cancellingAssignmentId.set(assignment.id);
    this.errorMessage.set('');
    this.http.patch<ReviewAssignment>(
      `http://localhost:3001/review-assignments/${assignment.id}`,
      { status: 'cancelled' },
    ).pipe(finalize(() => this.cancellingAssignmentId.set(null))).subscribe({
      next: updated => {
        this.assignments.update(items =>
          items.map(item => item.id === updated.id ? updated : item),
        );
        this.feedbackRequests.update(items => items.map(item =>
          item.reviewAssignmentId === assignment.id &&
          (item.status === 'pending' || item.status === 'in_progress')
            ? { ...item, status: 'cancelled' as const }
            : item,
        ));
        this.confirmCancellationId.set(null);
        this.successMessage.set(`Review for ${this.employeeName(assignment.revieweeId)} cancelled.`);
      },
      error: error => {
        console.error('Failed to cancel review:', error);
        this.errorMessage.set(error.error?.error ?? 'Could not cancel this review.');
      },
    });
  }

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

    forkJoin({
      assignments: this.assignmentService.getAssignments(),
      responses: this.http.get<ReviewResponse[]>('http://localhost:3001/review-responses', {
        params: { respondentRole: 'manager' },
      }),
      feedbackRequests: this.feedbackRequestService.getRequests(),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: ({ assignments, responses, feedbackRequests }) => {
          this.assignments.set(assignments);
          this.managerResponses.set(responses);
          this.feedbackRequests.set(feedbackRequests);
        },
        error: (error) => {
          console.error('Failed to load manager dashboard:', error);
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
    if (!this.availablePeersForAssignment(assignmentId).some(employee => employee.id === respondentId)) {
      this.errorMessage.set('This employee has already been requested for this review.');
      return;
    }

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
        next: (createdRequest) => {
          this.feedbackRequests.update(items => [...items, createdRequest]);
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

  availablePeersForAssignment(assignmentId: string) {
    const assignment = this.assignments().find(item => item.id === assignmentId);
    if (!assignment) return [];
    const alreadyRequested = new Set(
      this.feedbackRequests()
        .filter(request => request.reviewAssignmentId === assignmentId)
        .map(request => request.respondentId),
    );
    return this.employees.filter(employee =>
      employee.id !== assignment.revieweeId &&
      employee.id !== assignment.managerId &&
      !alreadyRequested.has(employee.id),
    );
  }

  availablePeers(assignment: ReviewAssignment) {
    return this.availablePeersForAssignment(assignment.id);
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
