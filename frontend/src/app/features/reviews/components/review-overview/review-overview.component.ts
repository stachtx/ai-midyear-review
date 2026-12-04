import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AiSummary, FeedbackRequest, FeedbackResponse, FormAnswer, FormQuestion,
  ReviewAssignment, ReviewResponse,
} from '../../../../core/models/review-form.model';
import { DEMO_USERS, DemoSessionService } from '../../../../core/services/demo-session.service';

type ReviewDetails = {
  assignment: ReviewAssignment;
  reviewResponses: ReviewResponse[];
  feedbackRequests: FeedbackRequest[];
  feedbackResponses: FeedbackResponse[];
  aiSummaries: AiSummary[];
};

@Component({
  selector: 'app-review-overview',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './review-overview.component.html',
  styleUrl: './review-overview.component.scss',
})
export class ReviewOverviewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly session = inject(DemoSessionService);
  private readonly apiUrl = 'http://localhost:3001';

  readonly details = signal<ReviewDetails | null>(null);
  readonly isLoading = signal(true);
  readonly isGenerating = signal(false);
  readonly errorMessage = signal('');
  readonly summaryError = signal('');

  readonly assignment = computed(() => this.details()?.assignment ?? null);
  readonly managerResponse = computed(() => this.details()?.reviewResponses.find(r => r.respondentRole === 'manager') ?? null);
  readonly employeeResponse = computed(() => this.details()?.reviewResponses.find(r => r.respondentRole === 'reviewee') ?? null);
  readonly summary = computed(() => [...(this.details()?.aiSummaries ?? [])]
    .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt))[0] ?? null);
  readonly hasSubmittedAnswers = computed(() => {
    const data = this.details();
    if (!data) return false;
    return data.reviewResponses.some(r => r.status === 'submitted') ||
      data.feedbackResponses.some(r => r.status === 'submitted');
  });

  ngOnInit(): void {
    const user = this.session.currentUser();
    const id = this.route.snapshot.paramMap.get('id');
    if (!user?.roles.includes('manager') || !id) {
      this.errorMessage.set('Select a Manager profile to view this review.');
      this.isLoading.set(false);
      return;
    }
    this.loadDetails(id);
  }

  private loadDetails(id: string): void {
    this.http.get<ReviewDetails>(`${this.apiUrl}/review-assignments/${encodeURIComponent(id)}/details`)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: data => {
          if (data.assignment.managerId !== this.session.currentUser()?.id) {
            this.errorMessage.set('Only the assigned manager may view this overview.');
            return;
          }
          this.details.set(data);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(error.error?.error ?? `Could not load review overview (HTTP ${error.status}).`);
        },
      });
  }

  generateSummary(): void {
    const assignment = this.assignment();
    if (!assignment || this.isGenerating() || !this.hasSubmittedAnswers() || assignment.status === 'cancelled') return;
    this.isGenerating.set(true);
    this.summaryError.set('');
    this.http.post<AiSummary>(
      `${this.apiUrl}/api/review-assignments/${encodeURIComponent(assignment.id)}/ai-summary`,
      {},
    ).pipe(finalize(() => this.isGenerating.set(false))).subscribe({
      next: summary => {
        this.details.update(data => data ? { ...data, aiSummaries: [...data.aiSummaries, summary] } : data);
      },
      error: (error: HttpErrorResponse) => {
        this.summaryError.set(error.error?.error ?? `AI summary failed (HTTP ${error.status}).`);
      },
    });
  }

  questionsFor(role: 'manager' | 'reviewee'): FormQuestion[] {
    return this.assignment()?.templateSnapshot.questions.filter(q => q.respondents.includes(role)) ?? [];
  }

  peerQuestions(request: FeedbackRequest): FormQuestion[] {
    return request.feedbackTemplateSnapshot.questions.filter(q => q.respondents.includes('peer'));
  }

  feedbackResponse(requestId: string): FeedbackResponse | null {
    return this.details()?.feedbackResponses.find(response => response.feedbackRequestId === requestId) ?? null;
  }

  answerText(answers: FormAnswer[] | undefined, questionId: string): string {
    const answer = answers?.find(a => a.questionId === questionId);
    return answer === undefined ? 'Not answered' : String(answer.value);
  }

  personName(userId: string): string {
    const user = DEMO_USERS.find(item => item.id === userId);
    return user ? `${user.firstName} ${user.lastName}` : 'Unknown employee';
  }
}
