import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import {
  FeedbackRequest,
  FeedbackResponse,
  ReviewAssignment,
  ReviewResponse,
} from '../../../../core/models/review-form.model';
import { DEMO_USERS, DemoSessionService } from '../../../../core/services/demo-session.service';
import { FeedbackRequestService } from '../../../../core/services/feedback-request.service';
import { ReviewAssignmentService } from '../../../../core/services/review-assignment.service';

@Component({
  selector: 'app-employee-dashboard',
  imports: [RouterLink],
  templateUrl: './employee-dashboard.component.html',
  styleUrl: './employee-dashboard.component.scss',
})
export class EmployeeDashboardComponent implements OnInit {
  private readonly session = inject(DemoSessionService);
  private readonly router = inject(Router);
  private readonly assignmentService = inject(ReviewAssignmentService);
  private readonly feedbackRequestService = inject(FeedbackRequestService);
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3001';

  readonly currentUser = this.session.currentUser;
  readonly assignments = signal<ReviewAssignment[]>([]);
  readonly feedbackRequests = signal<FeedbackRequest[]>([]);
  readonly reviewResponses = signal<ReviewResponse[]>([]);
  readonly feedbackResponses = signal<FeedbackResponse[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly myReviews = computed(() =>
    this.assignments().filter((assignment) => assignment.revieweeId === this.currentUser()?.id),
  );

  readonly activeFeedbackRequests = computed(() =>
    this.feedbackRequests().filter(
      (request) => request.status !== 'cancelled' && request.status !== 'declined',
    ),
  );

  ngOnInit(): void {
    const user = this.currentUser();
    if (!user || !user.roles.includes('employee')) {
      this.errorMessage.set('Please select an employee profile.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      assignments: this.assignmentService.getAssignments(),
      feedbackRequests: this.feedbackRequestService.getMyRequests(user.id),
      reviewResponses: this.http.get<ReviewResponse[]>(`${this.apiUrl}/review-responses`, {
        params: { respondentId: user.id, respondentRole: 'reviewee' },
      }),
      feedbackResponses: this.http.get<FeedbackResponse[]>(`${this.apiUrl}/feedback-responses`, {
        params: { respondentId: user.id },
      }),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: ({ assignments, feedbackRequests, reviewResponses, feedbackResponses }) => {
          this.assignments.set(assignments);
          this.feedbackRequests.set(feedbackRequests);
          this.reviewResponses.set(reviewResponses);
          this.feedbackResponses.set(feedbackResponses);
        },
        error: (error) => {
          console.error('Failed to load employee dashboard:', error);
          this.errorMessage.set('Could not load your tasks. Check the backend and demo session.');
        },
      });
  }

  hasReviewResponse(assignmentId: string): boolean {
    return this.reviewResponses().some((response) => response.reviewAssignmentId === assignmentId);
  }

  hasFeedbackResponse(requestId: string): boolean {
    return this.feedbackResponses().some(
      (response) =>
        response.feedbackRequestId === requestId &&
        response.respondentId === this.currentUser()?.id,
    );
  }

  isReviewSubmitted(assignmentId: string): boolean {
    return this.reviewResponses().some(
      (response) => response.reviewAssignmentId === assignmentId && response.status === 'submitted',
    );
  }

  hasReviewDraft(assignmentId: string): boolean {
    return this.reviewResponses().some(
      (response) => response.reviewAssignmentId === assignmentId && response.status !== 'submitted',
    );
  }

  employeeName(id: string): string {
    const user = DEMO_USERS.find((employee) => employee.id === id);
    return user ? `${user.firstName} ${user.lastName}` : 'Unknown employee';
  }

  feedbackSubject(request: FeedbackRequest): string {
    const assignment = this.assignments().find((item) => item.id === request.reviewAssignmentId);
    return assignment ? this.employeeName(assignment.revieweeId) : 'Unknown employee';
  }

  logout(): void {
    this.session.logout();
    void this.router.navigateByUrl('/');
  }

  displayName(): string {
    const user = this.currentUser();
    return user ? `${user.firstName} ${user.lastName}` : 'Employee';
  }
}
