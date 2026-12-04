import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ManagerReviewListComponent } from './manager-review-list.component';

describe('ManagerReviewListComponent', () => {
  let component: ManagerReviewListComponent;
  let fixture: ComponentFixture<ManagerReviewListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerReviewListComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerReviewListComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
