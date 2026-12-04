import { Component, inject } from '@angular/core';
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

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-form-fill',
  styleUrl: './form-fill.component.scss',
  templateUrl: './form-fill.component.html',
})
export class FormFillComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly formTemplateService = inject(FormTemplateService);
  template: FormTemplate | undefined;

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
        this.template = template;
        this.buildAnswerControls(template);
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
}
