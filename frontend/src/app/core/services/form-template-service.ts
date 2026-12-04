import { inject, Service, signal } from '@angular/core';
import { FormTemplate } from '../models/review-form.model';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

@Service()
export class FormTemplateService {
  private readonly _templates = signal<FormTemplate[]>([]);
  readonly templates = this._templates.asReadonly();

  private readonly http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:3000/templates';

  addTemplate(template: FormTemplate): Observable<FormTemplate> {
    return this.http.post<FormTemplate>(this.apiUrl, template);
  }

  getTemplateByIdFromApi(id: string): Observable<FormTemplate> {
    return this.http.get<FormTemplate>(`${this.apiUrl}/${id}`);
  }

  updateTemplateById(id: string, template: FormTemplate): void {
    this._templates.update((value) =>
      value.map((value1) => (value1.id === id ? template : value1)),
    );
  }

  archiveTemplate(id: string): Observable<FormTemplate> {
    return this.http.patch<FormTemplate>(`${this.apiUrl}/${id}`, { status: 'archived' }).pipe(
      tap((updatedTemplate) => {
        this._templates.update((templates) =>
          templates.map((template) => (template.id === id ? updatedTemplate : template)),
        );
      }),
    );
  }

  loadTemplates(): void {
    this.http.get<FormTemplate[]>(this.apiUrl).subscribe({
      next: (templates) => {
        this._templates.set(templates);
      },
      error: (error) => {
        console.error('Failed to load templates', error);
      },
    });
  }
}
