import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { FormTemplate } from '../models/review-form.model';

@Injectable({ providedIn: 'root' })
export class FormTemplateService {
  private readonly http = inject(HttpClient);
  private readonly url = 'http://localhost:3001/templates';
  private readonly state = signal<FormTemplate[]>([]);
  readonly templates = this.state.asReadonly();
  readonly loadError = signal('');

  loadTemplates(): void {
    this.loadError.set('');
    this.http.get<FormTemplate[]>(this.url).subscribe({
      next: (templates) => this.state.set(templates),
      error: (error) => {
        console.error('Cannot load templates:', error);
        this.loadError.set('Could not load templates from the API.');
      },
    });
  }

  getTemplateByIdFromApi(id: string): Observable<FormTemplate> {
    return this.http.get<FormTemplate>(`${this.url}/${encodeURIComponent(id)}`);
  }

  addTemplate(template: FormTemplate): Observable<FormTemplate> {
    return this.http.post<FormTemplate>(this.url, template).pipe(
      tap((saved) => this.state.update((items) => [...items, saved])),
    );
  }

  updateTemplate(id: string, patch: Partial<Pick<FormTemplate, 'name' | 'description' | 'formType' | 'status' | 'version' | 'questions'>>): Observable<FormTemplate> {
    return this.http.patch<FormTemplate>(`${this.url}/${encodeURIComponent(id)}`, patch).pipe(
      tap((saved) => this.state.update((items) => items.map((item) => item.id === id ? saved : item))),
    );
  }

  getTemplateUsage(): Observable<Record<string, { reviewAssignments: number; feedbackRequests: number; total: number }>> {
    return this.http.get<Record<string, { reviewAssignments: number; feedbackRequests: number; total: number }>>(`${this.url}/usage`);
  }

  deleteTemplate(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${encodeURIComponent(id)}`).pipe(
      tap(() => this.state.update((items) => items.filter((item) => item.id !== id))),
    );
  }

  archiveTemplate(id: string): Observable<FormTemplate> {
    return this.updateTemplate(id, { status: 'archived' });
  }

  activateTemplate(id: string): Observable<FormTemplate> {
    return this.updateTemplate(id, { status: 'active' });
  }
}
