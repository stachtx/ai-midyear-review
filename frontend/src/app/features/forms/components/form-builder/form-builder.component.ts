import { Component, inject } from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { FormTemplate, FormType, QuestionType } from '../../../../core/models/review-form.model';
import { FormQuestion, RespondentRole } from '../../../../core/models/review-form.model';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-form-builder',
  imports: [ReactiveFormsModule],
  templateUrl: './form-builder.component.html',
  styleUrl: './form-builder.component.scss',
})
export class FormBuilderComponent {
  private readonly fb = inject(FormBuilder);
  private readonly formTemplateService = inject(FormTemplateService);
  private readonly router = inject(Router);
  readonly reviewForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    description: [''],
    formType: this.fb.nonNullable.control<FormType>('performance_review', Validators.required),
    questions: this.fb.array<
      FormGroup<{
        title: FormControl<string>;
        questionType: FormControl<QuestionType>;
        required: FormControl<boolean>;
        manager: FormControl<boolean>;
        reviewee: FormControl<boolean>;
        optionsText: FormControl<string>;
      }>
    >([]),
  });

  get questions() {
    return this.reviewForm.controls.questions;
  }

  addQuestion(): void {
    const question = this.fb.nonNullable.group({
      title: ['', Validators.required],
      questionType: this.fb.nonNullable.control<QuestionType>('text', Validators.required),
      required: [true],
      manager: [true],
      reviewee: [true],
      optionsText: [''],
    });

    this.questions.push(question);
  }

  removeQuestion(index: number): void {
    this.questions.removeAt(index);
  }

  saveTemplate(): void {
    if (this.reviewForm.invalid) {
      return;
    }

    const formValue = this.reviewForm.getRawValue();

    const questions: FormQuestion[] = formValue.questions.map((question) => {
      const respondents: RespondentRole[] = [];

      if (formValue.formType === 'peer_feedback') {
        respondents.push('peer');
      } else {
        if (question.manager) respondents.push('manager');
        if (question.reviewee) respondents.push('reviewee');
      }

      const base = {
        id: crypto.randomUUID(),
        title: question.title.trim(),
        required: question.required,
        respondents,
      };

      switch (question.questionType) {
        case 'text':
          return {
            ...base,
            questionType: 'text',
          };

        case 'rating':
          return {
            ...base,
            questionType: 'rating',
            ratingScale: {
              min: 1,
              max: 5,
            },
          };

        case 'single-choice':
          return {
            ...base,
            questionType: 'single-choice',
            options: question.optionsText
              .split('\n')
              .map((option) => option.trim())
              .filter((option) => option.length > 0),
          };
      }
    });

    if (questions.length === 0) {
      alert('Add at least one question.');
      return;
    }

    if (questions.some((q) => q.respondents.length === 0)) {
      alert('Every question must have at least one respondent.');
      return;
    }

    if (questions.some((q) => q.questionType === 'single-choice' && new Set(q.options).size < 2)) {
      alert('Single-choice questions need at least two different options.');
      return;
    }

    console.log(questions);
    console.log(this.reviewForm.getRawValue());
    const now = new Date().toISOString();

    const template: FormTemplate = {
      id: crypto.randomUUID(),
      name: formValue.name.trim(),
      description: formValue.description.trim(),
      formType: formValue.formType,
      status: 'draft',
      version: 1,
      questions,
      createdById: 'mock-manager-1',
      createdAt: now,
      updatedAt: now,
    };

    this.formTemplateService.addTemplate(template).subscribe({
      next: () => {
        console.log('Saved template:', template);
        this.router.navigate(['/manager/forms']);

      },
      error: (error) => {
        console.error('Failed to save template:', error);
      },
    });
  }
}
