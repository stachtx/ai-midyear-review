import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, switchMap, of } from 'rxjs';

import {
  FeedbackRequest,
  FeedbackResponse,
  FormAnswer,
  FormQuestion,
  ReviewAssignment,
  ReviewResponse,
} from '../../../../core/models/review-form.model';
import { DemoSessionService } from '../../../../core/services/demo-session.service';

type TaskMode = 'review' | 'feedback';
type ExistingResponse = ReviewResponse | FeedbackResponse;

@Component({
  selector: 'app-employee-task-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './employee-task-form.component.html',
  styleUrl: './employee-task-form.component.scss',
})
export class EmployeeTaskFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly session = inject(DemoSessionService);
  private readonly apiUrl = 'http://localhost:3001';

  readonly mode = this.route.snapshot.data['mode'] as TaskMode;
  readonly questions = signal<FormQuestion[]>([]);
  readonly title = signal('');
  readonly description = signal('');
  readonly subject = signal('');
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly isSubmitted = signal(false);
  readonly isUnavailable = signal(false);
  readonly errorMessage = signal('');

  readonly answers = new FormRecord<FormControl<string | number | null>>({});
  readonly reviewForm = new FormGroup({ answers: this.answers });

  private existingResponse: ExistingResponse | null = null;

  ngOnInit(): void {
    const user = this.session.currentUser();
    const id = this.route.snapshot.paramMap.get('id');
    if (!user?.roles.includes('employee') || !id) {
      this.errorMessage.set('Please select an employee profile.');
      this.isLoading.set(false);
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
            this.errorMessage.set('This review is not assigned to you.');
            return;
          }
          this.title.set(task.templateSnapshot.name);
          this.description.set(task.templateSnapshot.description ?? '');
          this.subject.set('Self-assessment');
          this.isUnavailable.set(task.status === 'cancelled' || task.status === 'draft');
          this.setupQuestions(task.templateSnapshot.questions.filter((q) => q.respondents.includes('reviewee')));
          this.restoreResponse(responses.find((r) => r.respondentId === user.id) ?? null);
        },
        error: (error) => this.handleError(error),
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
            this.errorMessage.set('This feedback request is not assigned to you.');
            return;
          }
          this.title.set(task.feedbackTemplateSnapshot.name);
          this.description.set(task.feedbackTemplateSnapshot.description ?? '');
          this.subject.set('Peer feedback');
          this.isUnavailable.set(!['pending', 'in_progress'].includes(task.status));
          this.setupQuestions(task.feedbackTemplateSnapshot.questions.filter((q) => q.respondents.includes('peer')));
          this.restoreResponse(responses.find((r) => r.respondentId === user.id) ?? null);
        },
        error: (error) => this.handleError(error),
      });
    } else {
      this.errorMessage.set('Unknown task type.');
      this.isLoading.set(false);
    }
  }

  ratingValues(question: FormQuestion): number[] {
    if (question.questionType !== 'rating') return [];
    return Array.from(
      { length: question.ratingScale.max - question.ratingScale.min + 1 },
      (_, index) => question.ratingScale.min + index,
    );
  }

  saveDraft(): void {
    this.save('in_progress');
  }

  submit(): void {
    this.save('submitted');
  }

  private setupQuestions(questions: FormQuestion[]): void {
    this.questions.set(questions);
    for (const question of questions) {
      this.answers.addControl(question.id, new FormControl<string | number | null>(
        question.questionType === 'rating' ? null : '',
        [
          ...(question.required ? [Validators.required] : []),
          ...(question.questionType === 'text' ? [Validators.maxLength(4000)] : []),
        ],
      ));
    }
  }

  private restoreResponse(response: ExistingResponse | null): void {
    this.existingResponse = response;
    if (!response) return;
    this.isSubmitted.set(response.status === 'submitted');
    for (const answer of response.answers) {
      this.answers.controls[answer.questionId]?.setValue(answer.value);
    }
    if (this.isSubmitted()) this.reviewForm.disable();
  }

  private buildAnswers(): FormAnswer[] {
    const values = this.answers.getRawValue();
    return this.questions().flatMap((question): FormAnswer[] => {
      const value = values[question.id];
      if (value === null || value === undefined || value === '') return [];
      switch (question.questionType) {
        case 'text':
          if (typeof value !== 'string' || value.trim() === '') return [];
          return [{ questionId: question.id, questionType: 'text', value: value.trim() }];
        case 'rating':
          if (typeof value !== 'number') return [];
          return [{ questionId: question.id, questionType: 'rating', value }];
        case 'single-choice':
          if (typeof value !== 'string') return [];
          return [{ questionId: question.id, questionType: 'single-choice', value }];
      }
    });
  }

  private save(status: 'in_progress' | 'submitted'): void {
    if (this.isSaving() || this.isSubmitted() || this.isUnavailable() || this.isLoading()) return;
    if (status === 'submitted' && this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.errorMessage.set('Complete all required questions before submitting.');
      return;
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    const answers = this.buildAnswers();
    const collection = this.mode === 'review' ? 'review-responses' : 'feedback-responses';
    const payload = this.mode === 'review'
      ? { reviewAssignmentId: id, respondentRole: 'reviewee', status, answers }
      : { feedbackRequestId: id, status, answers };
    const url = this.existingResponse
      ? `${this.apiUrl}/${collection}/${this.existingResponse.id}`
      : `${this.apiUrl}/${collection}`;
    const request = this.existingResponse
      ? this.http.patch<ExistingResponse>(url, { status, answers })
      : this.http.post<ExistingResponse>(url, payload);

    this.isSaving.set(true);
    this.errorMessage.set('');
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => { void this.router.navigate(['/employee']); },
      error: (error) => this.handleError(error),
    });
  }

  private handleError(error: unknown): void {
    console.error('Employee task request failed:', error);
    const message = error instanceof HttpErrorResponse
      ? error.error?.error ?? `Request failed (HTTP ${error.status}).`
      : 'Could not load or save this task.';
    this.errorMessage.set(typeof message === 'string' ? message : 'Could not complete the request.');
  }
}
