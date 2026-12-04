import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/auth/components/user-selection/user-selection.component').then(
        (m) => m.UserSelectionComponent,
      ),
  },
  {
    path: 'manager/forms/new',
    loadComponent: () =>
      import('./features/forms/components/form-builder/form-builder.component').then(
        (m) => m.FormBuilderComponent,
      ),
  },
  {
    path: 'manager/forms',
    loadComponent: () =>
      import('./features/forms/components/form-template-list/form-template-list.component').then(
        (m) => m.FormTemplateListComponent,
      ),
  },
  {
    path: 'forms/:id/fill',
    loadComponent: () =>
      import('./features/forms/components/form-fill/form-fill.component').then(
        (m) => m.FormFillComponent,
      ),
  },
  {
    path: 'manager/reviews/new',
    loadComponent: () =>
      import('./features/reviews/components/review-assignment-create/review-assignment-create.component').then(
        (m) => m.ReviewAssignmentCreateComponent,
      ),
  },
  {
    path: 'manager/reviews',
    loadComponent: () =>
      import('./features/reviews/components/manager-review-list/manager-review-list.component').then(
        (m) => m.ManagerReviewListComponent,
      ),
  },
  {
    path: 'employee',
    loadComponent: () =>
      import('./features/employee/components/employee-dashboard/employee-dashboard.component').then(
        (m) => m.EmployeeDashboardComponent,
      ),
  },
  {
    path: 'manager/forms/:id/edit',
    loadComponent: () =>
      import('./features/forms/components/form-builder/form-builder.component').then(
        (m) => m.FormBuilderComponent,
      ),
  },
  {
    path: 'employee/reviews/:id/fill',
    data: { mode: 'review' },
    loadComponent: () =>
      import('./features/employee/components/employee-task-form/employee-task-form.component').then(
        (m) => m.EmployeeTaskFormComponent,
      ),
  },
  {
    path: 'employee/feedback/:id/fill',
    data: { mode: 'feedback' },
    loadComponent: () =>
      import('./features/employee/components/employee-task-form/employee-task-form.component').then(
        (m) => m.EmployeeTaskFormComponent,
      ),
  },
  {
    path: 'manager/reviews/:id/fill',
    loadComponent: () =>
      import('./features/reviews/components/manager-review-form/manager-review-form.component').then(
        (m) => m.ManagerReviewFormComponent,
      ),
  },
  {
    path: 'manager/reviews/:id/overview',
    loadComponent: () =>
      import('./features/reviews/components/review-overview/review-overview.component').then(
        (m) => m.ReviewOverviewComponent,
      ),
  },
  {
    path: 'manager/reviews/archived',
    loadComponent: () =>
      import('./features/reviews/components/archived-review-list/archived-review-list.component').then(
        (m) => m.ArchivedReviewListComponent,
      ),
  },
  {
    path: 'employee/reviews/:id/fill',
    data: { mode: 'review' },
    loadComponent: () =>
      import('./features/employee/components/employee-task-form/employee-task-form.component').then(
        (m) => m.EmployeeTaskFormComponent,
      ),
  },
  {
    path: 'employee/feedback/:id/fill',
    data: { mode: 'feedback' },
    loadComponent: () =>
      import('./features/employee/components/employee-task-form/employee-task-form.component').then(
        (m) => m.EmployeeTaskFormComponent,
      ),
  },
  {
    path: 'employee/reviews/:id/view',
    data: { mode: 'review' },
    loadComponent: () =>
      import('./features/employee/components/employee-response-preview/employee-response-preview.component').then(
        (m) => m.EmployeeResponsePreviewComponent,
      ),
  },
  {
    path: 'employee/feedback/:id/view',
    data: { mode: 'feedback' },
    loadComponent: () =>
      import('./features/employee/components/employee-response-preview/employee-response-preview.component').then(
        (m) => m.EmployeeResponsePreviewComponent,
      ),
  },
  {
    path: 'manager/forms/archived',
    data: { archivedView: true },
    loadComponent: () =>
      import('./features/forms/components/form-template-list/form-template-list.component').then(
        (m) => m.FormTemplateListComponent,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
