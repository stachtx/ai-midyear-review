import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { FeedbackRequest, ISODate } from '../models/review-form.model';

export interface CreateFeedbackRequest {
  reviewAssignmentId: string;
  feedbackTemplateId: string;
  respondentId: string;
  dueDate?: ISODate;
}

@Injectable({ providedIn: 'root' })
export class FeedbackRequestService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3001/feedback-requests';

  createRequest(request: CreateFeedbackRequest): Observable<FeedbackRequest> {
    return this.http.post<FeedbackRequest>(this.apiUrl, request);
  }

  getRequests(): Observable<FeedbackRequest[]> {
    return this.http.get<FeedbackRequest[]>(this.apiUrl);
  }

  getMyRequests(respondentId: string): Observable<FeedbackRequest[]> {
    return this.http.get<FeedbackRequest[]>(this.apiUrl, {
      params: { respondentId },
    });
  }
}
