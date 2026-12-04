import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import {
  FormAnswer,
  FormQuestion,
  ReviewAssignment,
  ReviewResponse,
} from '../../../../core/models/review-form.model';
import { DemoSessionService } from '../../../../core/services/demo-session.service';

@Component({
  selector: 'app-manager-review-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './manager-review-form.component.html',
  styleUrl: './manager-review-form.component.scss',
})
export class ManagerReviewFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly session = inject(DemoSessionService);
  private readonly apiUrl = 'http://localhost:3001';

  readonly title = signal('Manager Performance Review');
  readonly description = signal('');
  readonly questions = signal<FormQuestion[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly isSubmitted = signal(false);
  readonly isUnavailable = signal(false);
  readonly errorMessage = signal('');

  readonly answers = new FormRecord<FormControl<string | number | null>>({});
  readonly reviewForm = new FormGroup({ answers: this.answers });

  private existingResponse: ReviewResponse | null = null;

  ngOnInit(): void {
    const user = this.session.currentUser();
    const id = this.route.snapshot.paramMap.get('id');
    if (!user?.roles.includes('manager') || !id) {
      this.errorMessage.set('Please select a manager profile.');
      this.isLoading.set(false);
      return;
    }

    forkJoin({
      assignment: this.http.get<ReviewAssignment>(`${this.apiUrl}/review-assignments/${id}`),
      responses: this.http.get<ReviewResponse[]>(`${this.apiUrl}/review-responses`, {
        params: { reviewAssignmentId: id, respondentRole: 'manager' },
      }),
    }).pipe(finalize(() => this.isLoading.set(false))).subscribe({
      next: ({ assignment, responses }) => {
        if (assignment.managerId !== user.id) {
          this.errorMessage.set('This review is not assigned to you as manager.');
          return;
        }
        this.title.set(assignment.templateSnapshot.name);
        this.description.set(assignment.templateSnapshot.description ?? '');
        this.isUnavailable.set(assignment.status === 'cancelled' || assignment.status === 'draft');
        const managerQuestions = assignment.templateSnapshot.questions.filter((q) => q.respondents.includes('manager'));
        this.questions.set(managerQuestions);
        for (const question of managerQuestions) {
          this.answers.addControl(question.id, new FormControl<string | number | null>(
            question.questionType === 'rating' ? null : '',
            [
              ...(question.required ? [Validators.required] : []),
              ...(question.questionType === 'text' ? [Validators.maxLength(4000)] : []),
            ],
          ));
        }
        const response = responses.find((r) => r.respondentId === user.id) ?? null;
        this.existingResponse = response;
        if (response) {
          this.isSubmitted.set(response.status === 'submitted');
          for (const answer of response.answers) {
            this.answers.controls[answer.questionId]?.setValue(answer.value);
          }
        }
        if (this.isSubmitted() || this.isUnavailable()) this.reviewForm.disable();
      },
      error: (error) => this.handleError(error),
    });
  }

  ratingValues(question: FormQuestion): number[] {
    if (question.questionType !== 'rating') return [];
    return Array.from(
      { length: question.ratingScale.max - question.ratingScale.min + 1 },
      (_, index) => question.ratingScale.min + index,
    );
  }

  saveDraft(): void { this.save('in_progress'); }
  submit(): void { this.save('submitted'); }

  private buildAnswers(): FormAnswer[] {
    const values = this.answers.getRawValue();
    return this.questions().flatMap((question): FormAnswer[] => {
      const value = values[question.id];
      if (value === null || value === undefined || value === '') return [];
      switch (question.questionType) {
        case 'text':
          return typeof value === 'string' && value.trim()
            ? [{ questionId: question.id, questionType: 'text', value: value.trim() }]
            : [];
        case 'rating':
          return typeof value === 'number'
            ? [{ questionId: question.id, questionType: 'rating', value }]
            : [];
        case 'single-choice':
          return typeof value === 'string'
            ? [{ questionId: question.id, questionType: 'single-choice', value }]
            : [];
      }
    });
  }

  private save(status: 'in_progress' | 'submitted'): void {
    if (this.isLoading() || this.isSaving() || this.isSubmitted() || this.isUnavailable()) return;
    if (status === 'submitted' && this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.errorMessage.set('Complete all required questions before submitting.');
      return;
    }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    const answers = this.buildAnswers();
    const request = this.existingResponse
      ? this.http.patch<ReviewResponse>(`${this.apiUrl}/review-responses/${this.existingResponse.id}`, { status, answers })
      : this.http.post<ReviewResponse>(`${this.apiUrl}/review-responses`, {
          reviewAssignmentId: id,
          respondentRole: 'manager',
          status,
          answers,
        });

    this.isSaving.set(true);
    this.errorMessage.set('');
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => { void this.router.navigate(['/manager/reviews', id, 'overview']); },
      error: (error) => this.handleError(error),
    });
  }

  private handleError(error: unknown): void {
    console.error('Manager review failed:', error);
    const detail = error instanceof HttpErrorResponse
      ? error.error?.error ?? `Request failed (HTTP ${error.status}).`
      : 'Could not load or save this review.';
    this.errorMessage.set(typeof detail === 'string' ? detail : 'Could not complete the request.');
  }
}
