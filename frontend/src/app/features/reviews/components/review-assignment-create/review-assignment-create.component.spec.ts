import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReviewAssignmentCreateComponent } from './review-assignment-create.component';

describe('ReviewAssignmentCreateComponent', () => {
  let component: ReviewAssignmentCreateComponent;
  let fixture: ComponentFixture<ReviewAssignmentCreateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReviewAssignmentCreateComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReviewAssignmentCreateComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
