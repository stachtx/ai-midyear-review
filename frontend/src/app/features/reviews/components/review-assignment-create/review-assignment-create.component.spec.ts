import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { ReviewAssignmentService } from '../../../../core/services/review-assignment.service';
import { ReviewAssignmentCreateComponent } from './review-assignment-create.component';

describe('ReviewAssignmentCreateComponent', () => {
  let component: ReviewAssignmentCreateComponent;
  let fixture: ComponentFixture<ReviewAssignmentCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReviewAssignmentCreateComponent],
      providers: [
        provideRouter([]),
        {
          provide: FormTemplateService,
          useValue: {
            templates: signal([]),
            loadTemplates: () => undefined,
          },
        },
        {
          provide: ReviewAssignmentService,
          useValue: {
            createAssignment: () => {
              throw new Error('Unexpected API request in component creation test');
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReviewAssignmentCreateComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should require a template and an employee', () => {
    expect(component.assignmentForm.valid).toBe(false);
    component.assignmentForm.patchValue({
      templateId: 'demo-template',
      revieweeId: 'mock-employee-1',
    });
    expect(component.assignmentForm.valid).toBe(true);
  });
});
