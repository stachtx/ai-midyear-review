import { Component, inject } from '@angular/core';
import { FormTemplateService } from '../../../../core/services/form-template-service';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-form-template-list',
  styleUrl: './form-template-list.component.scss',
  templateUrl: './form-template-list.component.html',
})
export class FormTemplateListComponent {
  private readonly formTemplateService = inject(FormTemplateService);
  readonly templates = this.formTemplateService.templates;

  ngOnInit(): void {
    this.formTemplateService.loadTemplates();
  }

  archiveTemplate(id: string): void {
    this.formTemplateService.archiveTemplate(id).subscribe({
      error: (error) => {
        console.error('Failed to archive template:', error);
      },
    });
  }
}
