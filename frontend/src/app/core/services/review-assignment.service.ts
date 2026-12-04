import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ISODate, ReviewAssignment } from '../models/review-form.model';

export interface CreateReviewAssignmentRequest {
  templateId: string;
  revieweeId: string;
  dueDate?: ISODate;
}

@Injectable({
  providedIn: 'root',
})
export class ReviewAssignmentService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:3001/review-assignments';

  createAssignment(request: CreateReviewAssignmentRequest): Observable<ReviewAssignment> {
    return this.http.post<ReviewAssignment>(this.apiUrl, request);
  }

  getAssignments(): Observable<ReviewAssignment[]> {
    return this.http.get<ReviewAssignment[]>(this.apiUrl);
  }

  getAssignmentById(id: string): Observable<ReviewAssignment> {
    return this.http.get<ReviewAssignment>(`${this.apiUrl}/${id}`);
  }

  getMyAssignments(revieweeId: string): Observable<ReviewAssignment[]> {
    return this.http.get<ReviewAssignment[]>(this.apiUrl, {
      params: { revieweeId },
    });
  }
}
