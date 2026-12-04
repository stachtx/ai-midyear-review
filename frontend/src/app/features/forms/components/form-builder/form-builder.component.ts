import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  FormQuestion,
  FormTemplate,
  FormType,
  QuestionType,
  RespondentRole,
} from '../../../../core/models/review-form.model';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { DemoSessionService } from '../../../../core/services/demo-session.service';

type QuestionGroup = FormGroup<{
  title: FormControl<string>;
  questionType: FormControl<QuestionType>;
  required: FormControl<boolean>;
  manager: FormControl<boolean>;
  reviewee: FormControl<boolean>;
  optionsText: FormControl<string>;
}>;

@Component({
  selector: 'app-form-builder',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './form-builder.component.html',
  styleUrl: './form-builder.component.scss',
})
export class FormBuilderComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(FormTemplateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(DemoSessionService);

  readonly existingTemplate = signal<FormTemplate | null>(null);
  private readonly questionIds = new WeakMap<QuestionGroup, string>();
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly reviewForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    description: [''],
    formType: this.fb.nonNullable.control<FormType>('performance_review', Validators.required),
    questions: this.fb.array<QuestionGroup>([]),
  });

  constructor() {
    if (!this.route.snapshot.paramMap.has('id')) this.addQuestion();
  }

  get questions() { return this.reviewForm.controls.questions; }
  get isEditMode(): boolean { return this.route.snapshot.paramMap.has('id'); }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.isLoading.set(true);
    this.service.getTemplateByIdFromApi(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (template) => {
          this.existingTemplate.set(template);
          this.reviewForm.patchValue({
            name: template.name,
            description: template.description ?? '',
            formType: template.formType,
          });
          this.questions.clear();
          for (const question of template.questions) {
            this.addQuestion({
              title: question.title,
              questionType: question.questionType,
              required: question.required,
              manager: question.respondents.includes('manager'),
              reviewee: question.respondents.includes('reviewee'),
              optionsText: question.questionType === 'single-choice' ? question.options.join('\n') : '',
            }, question.id);
          }
        },
        error: (error) => {
          console.error('Cannot load template:', error);
          this.errorMessage.set('Could not load this template for editing.');
        },
      });
  }

  addQuestion(value?: {
    title: string;
    questionType: QuestionType;
    required: boolean;
    manager: boolean;
    reviewee: boolean;
    optionsText: string;
  }, id?: string): void {
    const controls = this.fb.nonNullable.group({
      title: [value?.title ?? '', Validators.required],
      questionType: this.fb.nonNullable.control<QuestionType>(value?.questionType ?? 'text', Validators.required),
      required: [value?.required ?? true],
      manager: [value?.manager ?? true],
      reviewee: [value?.reviewee ?? true],
      optionsText: [value?.optionsText ?? ''],
    });
    this.questionIds.set(controls, id ?? crypto.randomUUID());
    this.questions.push(controls);
  }

  removeQuestion(index: number): void { this.questions.removeAt(index); }

  saveTemplate(): void {
    this.errorMessage.set('');
    if (this.isSaving()) return;
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.errorMessage.set('Complete the template name and all question titles.');
      return;
    }
    if (this.questions.length === 0) {
      this.errorMessage.set('Add at least one question before saving.');
      return;
    }
    const values = this.reviewForm.getRawValue();
    if (!values.name.trim()) {
      this.errorMessage.set('Enter a non-empty template name.');
      return;
    }
    const old = this.existingTemplate();
    const questions: FormQuestion[] = [];
    for (const [index, question] of values.questions.entries()) {
      const roles: RespondentRole[] = values.formType === 'peer_feedback'
        ? ['peer']
        : [
          ...(question.manager ? (['manager'] as RespondentRole[]) : []),
          ...(question.reviewee ? (['reviewee'] as RespondentRole[]) : []),
        ];
      if (roles.length === 0) {
        this.errorMessage.set(`Question ${index + 1} needs at least one respondent.`);
        return;
      }
      const base = {
        id: this.questionIds.get(this.questions.at(index)) ?? crypto.randomUUID(),
        title: question.title.trim(),
        required: question.required,
        respondents: roles,
      };
      if (!question.title.trim()) {
        this.errorMessage.set(`Question ${index + 1} needs a title.`);
        return;
      }
      if (question.questionType === 'text') {
        questions.push({ ...base, questionType: 'text' });
      } else if (question.questionType === 'rating') {
        questions.push({ ...base, questionType: 'rating', ratingScale: { min: 1, max: 5 } });
      } else {
        const options = question.optionsText.split('\n').map((item) => item.trim()).filter(Boolean);
        if (new Set(options).size < 2) {
          this.errorMessage.set(`Question ${index + 1} needs two different answer options.`);
          return;
        }
        questions.push({ ...base, questionType: 'single-choice', options });
      }
    }

    const user = this.session.currentUser();
    if (!user || !user.roles.includes('manager')) {
      this.errorMessage.set('Select the Manager profile on the home screen before saving.');
      return;
    }

    this.isSaving.set(true);
    const now = new Date().toISOString();
    const request$ = old
      ? this.service.updateTemplate(old.id, {
          name: values.name.trim(),
          description: values.description.trim(),
          formType: values.formType,
          questions,
          version: old.version + 1,
        })
      : this.service.addTemplate({
          id: crypto.randomUUID(),
          name: values.name.trim(),
          description: values.description.trim(),
          formType: values.formType,
          status: 'draft',
          version: 1,
          questions,
          createdById: user.id,
          createdAt: now,
          updatedAt: now,
        });

    request$.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => { void this.router.navigate(['/manager/forms']); },
      error: (error) => {
        console.error('Template save failed:', error);
        this.errorMessage.set(error?.error?.error ?? `Could not save template (HTTP ${error.status ?? '?'}).`);
      },
    });
  }
}
