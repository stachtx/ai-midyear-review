import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { DEMO_USERS } from '../../../../core/services/demo-session.service';
import {
  CreateReviewAssignmentRequest,
  ReviewAssignmentService,
} from '../../../../core/services/review-assignment.service';

@Component({
  imports: [],
  selector: 'app-review-assignment-create',
  styleUrl: './review-assignment-create.component.scss',
  templateUrl: './review-assignment-create.component.html',
})
export class ReviewAssignmentCreateComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly templateService = inject(FormTemplateService);
  private readonly assignmentService = inject(ReviewAssignmentService);

  readonly templates = this.templateService.templates;

  readonly employees = DEMO_USERS.filter((user) => user.roles.includes('employee'));

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');

  readonly assignmentForm = this.fb.nonNullable.group({
    templateId: ['', Validators.required],
    revieweeId: ['', Validators.required],
    dueDate: [''],
  });

  assignReview(): void {
    if (this.assignmentForm.invalid) {
      this.assignmentForm.markAllAsTouched();
      return;
    }

    if (this.isSubmitting()) {
      return;
    }

    const { templateId, revieweeId, dueDate } = this.assignmentForm.getRawValue();

    const request: CreateReviewAssignmentRequest = {
      templateId,
      revieweeId,
      ...(dueDate ? { dueDate } : {}),
    };

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    this.assignmentService.createAssignment(request).subscribe({
      next: (assignment) => {
        this.isSubmitting.set(false);
        console.log('Created review assignment:', assignment);

        void this.router.navigate(['/manager/forms']);
      },
      error: (error) => {
        this.isSubmitting.set(false);
        this.errorMessage.set('Failed to assign performance review.');
        console.error('Assignment failed:', error);
      },
    });
  }
}
