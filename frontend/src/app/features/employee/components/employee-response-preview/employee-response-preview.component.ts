import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import {
  FeedbackRequest,
  FeedbackResponse,
  FormAnswer,
  FormQuestion,
  ReviewAssignment,
  ReviewResponse,
} from '../../../../core/models/review-form.model';
import { DemoSessionService } from '../../../../core/services/demo-session.service';

type PreviewMode = 'review' | 'feedback';

@Component({
  selector: 'app-employee-response-preview',
  imports: [RouterLink],
  templateUrl: './employee-response-preview.component.html',
  styleUrl: './employee-response-preview.component.scss',
})
export class EmployeeResponsePreviewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(DemoSessionService);
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3001';

  readonly mode = this.route.snapshot.data['mode'] as PreviewMode;
  readonly title = signal('');
  readonly description = signal('');
  readonly subject = signal('');
  readonly questions = signal<FormQuestion[]>([]);
  readonly answers = signal<FormAnswer[]>([]);
  readonly responseStatus = signal('');
  readonly submittedAt = signal<string | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  ngOnInit(): void {
    const user = this.session.currentUser();
    const id = this.route.snapshot.paramMap.get('id');

    if (!user?.roles.includes('employee') || !id) {
      this.fail('Select an employee profile to view your responses.');
      return;
    }

    if (this.mode === 'review') {
      forkJoin({
        task: this.http.get<ReviewAssignment>(`${this.apiUrl}/review-assignments/${id}`),
        responses: this.http.get<ReviewResponse[]>(`${this.apiUrl}/review-responses`, {
          params: { reviewAssignmentId: id, respondentRole: 'reviewee' },
        }),
      }).pipe(finalize(() => this.isLoading.set(false))).subscribe({
        next: ({ task, responses }) => {
          if (task.revieweeId !== user.id) {
            this.fail('You cannot view another employee’s self-assessment.');
            return;
          }
          const response = responses.find(item =>
            item.respondentId === user.id && item.respondentRole === 'reviewee',
          );
          if (!response) {
            this.fail('No self-assessment has been saved yet.');
            return;
          }
          this.title.set(task.templateSnapshot.name);
          this.description.set(task.templateSnapshot.description ?? '');
          this.subject.set('Your self-assessment');
          this.questions.set(task.templateSnapshot.questions.filter(question =>
            question.respondents.includes('reviewee'),
          ));
          this.setResponse(response);
        },
        error: error => this.handleError(error),
      });
    } else if (this.mode === 'feedback') {
      forkJoin({
        task: this.http.get<FeedbackRequest>(`${this.apiUrl}/feedback-requests/${id}`),
        responses: this.http.get<FeedbackResponse[]>(`${this.apiUrl}/feedback-responses`, {
          params: { feedbackRequestId: id },
        }),
      }).pipe(finalize(() => this.isLoading.set(false))).subscribe({
        next: ({ task, responses }) => {
          if (task.respondentId !== user.id) {
            this.fail('You cannot view feedback submitted by another employee.');
            return;
          }
          const response = responses.find(item => item.respondentId === user.id);
          if (!response) {
            this.fail('No feedback has been saved yet.');
            return;
          }
          this.title.set(task.feedbackTemplateSnapshot.name);
          this.description.set(task.feedbackTemplateSnapshot.description ?? '');
          this.subject.set('Your peer feedback');
          this.questions.set(task.feedbackTemplateSnapshot.questions.filter(question =>
            question.respondents.includes('peer'),
          ));
          this.setResponse(response);
        },
        error: error => this.handleError(error),
      });
    } else {
      this.fail('Unknown response type.');
    }
  }

  answerFor(questionId: string): string {
    const answer = this.answers().find(item => item.questionId === questionId);
    if (!answer) return 'Not answered';
    return String(answer.value);
  }

  private setResponse(response: ReviewResponse | FeedbackResponse): void {
    this.answers.set(response.answers);
    this.responseStatus.set(response.status);
    this.submittedAt.set(response.submittedAt);
  }

  private fail(message: string): void {
    this.errorMessage.set(message);
    this.isLoading.set(false);
  }

  private handleError(error: unknown): void {
    console.error('Could not load employee response preview:', error);
    if (error instanceof HttpErrorResponse) {
      this.fail(typeof error.error?.error === 'string'
        ? error.error.error
        : `Could not load response (HTTP ${error.status}).`);
      return;
    }
    this.fail('Could not load your response.');
  }
}
