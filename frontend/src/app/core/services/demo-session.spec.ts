import { TestBed } from '@angular/core/testing';
import { DemoSessionService } from './demo-session.service';

describe('DemoSessionService', () => {
  let service: DemoSessionService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DemoSessionService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
