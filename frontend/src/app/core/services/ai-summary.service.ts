import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { FormAnswer } from '../models/review-form.model';

export interface AiSummaryResult {
  summary: string;
}

@Injectable({
  providedIn: 'root',
})
export class AiSummaryService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:3001/api/summary';

  generateSummary(templateName: string, answers: FormAnswer[]): Observable<AiSummaryResult> {
    return this.http.post<AiSummaryResult>(this.apiUrl, {
      templateName,
      answers,
    });
  }
}
