import { Service, signal } from '@angular/core';
import { FormTemplate } from '../models/review-form.model';

@Service()
export class FormTemplateService {
  private readonly _templates = signal<FormTemplate[]>([]);
  readonly templates = this._templates.asReadonly();

  addTemplate(template: FormTemplate) {
    this._templates.update((value) => [...value, template]);
  }

  getTemplateById(id: string): FormTemplate | undefined {
    return this._templates().find((template) => template.id === id);
  }

  updateTemplateById(id: string, template: FormTemplate): void {
    this._templates.update((value) =>
      value.map((value1) => (value1.id === id ? template : value1)),
    );
  }

  archiveTemplate(id: string): void {
    this._templates.update((value) =>
      value.map((template) =>
        template.id === id ? { ...template, status: 'archived' } : template,
      ),
    );
  }
}
