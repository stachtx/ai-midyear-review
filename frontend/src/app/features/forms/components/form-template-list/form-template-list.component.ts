import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { FormTemplateService } from '../../../../core/services/form-template-service';

type TemplateUsage = Record<string, {
  reviewAssignments: number;
  feedbackRequests: number;
  total: number;
}>;

@Component({
  imports: [RouterLink],
  selector: 'app-form-template-list',
  templateUrl: './form-template-list.component.html',
  styleUrl: './form-template-list.component.scss',
})
export class FormTemplateListComponent implements OnInit {
  private readonly service = inject(FormTemplateService);
  private readonly route = inject(ActivatedRoute);
  readonly archivedView = this.route.snapshot.data['archivedView'] === true;
  readonly templates = this.service.templates;
  readonly visibleTemplates = computed(() =>
    this.templates().filter((template) =>
      this.archivedView ? template.status === 'archived' : template.status !== 'archived',
    ),
  );
  readonly archivedCount = computed(() =>
    this.templates().filter((template) => template.status === 'archived').length,
  );
  readonly loadError = this.service.loadError;
  readonly usage = signal<TemplateUsage>({});
  readonly usageLoaded = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly actionError = signal('');
  readonly successMessage = signal('');

  ngOnInit(): void {
    this.service.loadTemplates();
    this.refreshUsage();
  }

  private refreshUsage(): void {
    this.usageLoaded.set(false);
    this.service.getTemplateUsage().subscribe({
      next: (usage) => {
        this.usage.set(usage);
        this.usageLoaded.set(true);
      },
      error: (error) => {
        console.error('Failed to check template references:', error);
        this.actionError.set('Cannot verify assigned templates. Deleting is disabled.');
      },
    });
  }

  usageCount(id: string): number {
    return this.usage()[id]?.total ?? 0;
  }

  canDelete(id: string): boolean {
    return this.usageLoaded() && this.usageCount(id) === 0;
  }

  activateTemplate(id: string): void {
    if (this.busyId()) return;
    this.busyId.set(id);
    this.actionError.set('');
    this.successMessage.set('');
    this.service.activateTemplate(id).pipe(finalize(() => this.busyId.set(null))).subscribe({
      next: () => this.successMessage.set('Template activated.'),
      error: (error) => this.handleError(error, 'Could not activate template.'),
    });
  }

  archiveTemplate(id: string): void {
    if (this.busyId()) return;
    this.busyId.set(id);
    this.actionError.set('');
    this.successMessage.set('');
    this.service.archiveTemplate(id).pipe(finalize(() => this.busyId.set(null))).subscribe({
      next: () => this.successMessage.set('Template archived.'),
      error: (error) => this.handleError(error, 'Could not archive template.'),
    });
  }

  restoreTemplate(id: string): void {
    if (this.busyId()) return;
    this.busyId.set(id);
    this.actionError.set('');
    this.successMessage.set('');
    this.service.updateTemplate(id, { status: 'draft' })
      .pipe(finalize(() => this.busyId.set(null)))
      .subscribe({
        next: () => this.successMessage.set('Template restored as draft.'),
        error: (error) => this.handleError(error, 'Could not restore template.'),
      });
  }

  deleteTemplate(id: string, name: string): void {
    if (this.busyId() || !this.canDelete(id)) return;
    if (!window.confirm(`Permanently delete template "${name}"? This cannot be undone.`)) return;
    this.busyId.set(id);
    this.actionError.set('');
    this.successMessage.set('');
    this.service.deleteTemplate(id).pipe(finalize(() => this.busyId.set(null))).subscribe({
      next: () => {
        this.usage.update((entries) => {
          const updated = { ...entries };
          delete updated[id];
          return updated;
        });
        this.successMessage.set('Template deleted.');
      },
      error: (error) => {
        this.handleError(error, 'Could not delete template.');
        this.refreshUsage();
      },
    });
  }

  private handleError(error: { status?: number; error?: { error?: string } }, fallback: string): void {
    console.error(fallback, error);
    this.actionError.set(error.error?.error ?? `${fallback} (HTTP ${error.status ?? '?'})`);
  }
}
