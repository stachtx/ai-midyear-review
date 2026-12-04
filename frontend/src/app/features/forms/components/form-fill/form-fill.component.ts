import { Component, inject, signal } from '@angular/core';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { FormTemplate } from '../../../../core/models/review-form.model';
import { ActivatedRoute } from '@angular/router';
import {
  FormBuilder,
  FormControl,
  FormRecord,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { FormAnswer } from '../../../../core/models/review-form.model';
import { AiSummaryService } from '../../../../core/services/ai-summary.service';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-form-fill',
  styleUrl: './form-fill.component.scss',
  templateUrl: './form-fill.component.html',
})
export class FormFillComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly formTemplateService = inject(FormTemplateService);
  readonly template = signal<FormTemplate | undefined>(undefined);

  private readonly aiSummaryService = inject(AiSummaryService);

  readonly aiSummary = signal('');
  readonly isGeneratingSummary = signal(false);

  private readonly fb = inject(FormBuilder);

  readonly reviewForm = this.fb.group({
    answers: new FormRecord<FormControl<string | number | null>>({}),
  });

  get answers() {
    return this.reviewForm.controls.answers;
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      return;
    }

    this.formTemplateService.getTemplateByIdFromApi(id).subscribe({
      next: (template) => {
        this.buildAnswerControls(template);
        this.template.set(template);
      },
      error: (error) => {
        console.error('Failed to load template:', error);
      },
    });
  }

  private buildAnswerControls(template: FormTemplate): void {
    template.questions.forEach((question) => {
      const initialValue = question.questionType === 'rating' ? null : '';

      const control = new FormControl<string | number | null>(
        initialValue,
        question.required ? [Validators.required] : [],
      );

      this.answers.addControl(question.id, control);
    });
    console.log(this.reviewForm.getRawValue());
  }

  private buildAnswers(): FormAnswer[] {
    const template = this.template();

    if (!template) {
      return [];
    }

    const values = this.answers.getRawValue();

    return template.questions.flatMap((question): FormAnswer[] => {
      const value = values[question.id];

      if (value === null || value === '') {
        return [];
      }

      switch (question.questionType) {
        case 'text':
          if (typeof value !== 'string') {
            throw new Error('Invalid text answer');
          }

          return [
            {
              questionId: question.id,
              questionType: 'text',
              value,
            },
          ];

        case 'rating':
          if (typeof value !== 'number') {
            throw new Error('Invalid rating answer');
          }

          return [
            {
              questionId: question.id,
              questionType: 'rating',
              value,
            },
          ];

        case 'single-choice':
          if (typeof value !== 'string') {
            throw new Error('Invalid single-choice answer');
          }

          return [
            {
              questionId: question.id,
              questionType: 'single-choice',
              value,
            },
          ];
      }
    });
  }

  submitReview(): void {
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }

    const answers = this.buildAnswers();

    console.log('Answers to submit:', answers);
  }
}
