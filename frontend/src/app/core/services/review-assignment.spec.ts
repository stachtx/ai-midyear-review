import { TestBed } from '@angular/core/testing';
import { ReviewAssignmentService } from './review-assignment.service';

describe('ReviewAssignmentService', () => {
  let service: ReviewAssignmentService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ReviewAssignmentService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
