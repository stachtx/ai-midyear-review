import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DynamicReviewFormComponent } from './dynamic-review-form.component';

describe('DynamicReviewFormComponent', () => {
  let component: DynamicReviewFormComponent;
  let fixture: ComponentFixture<DynamicReviewFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DynamicReviewFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DynamicReviewFormComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
