import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'manager',
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    loadComponent: () =>
      import('./layout/app-shell/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      {
        path: 'manager',
        loadComponent: () =>
          import('./features/manager/manager-dashboard/manager-dashboard.component').then(
            (m) => m.ManagerDashboardComponent,
          ),
      },
      {
        path: 'manager/forms/new',
        loadComponent: () =>
          import('./features/manager/form-builder/form-builder.component').then(
            (m) => m.FormBuilderComponent,
          ),
      },
      {
        path: 'manager/reviews/:id',
        loadComponent: () =>
          import('./features/manager/review-details/review-details.component').then(
            (m) => m.ReviewDetailsComponent,
          ),
      },
      {
        path: 'employee',
        loadComponent: () =>
          import('./features/employee/employee-dashboard/employee-dashboard.component').then(
            (m) => m.EmployeeDashboardComponent,
          ),
      },
      {
        path: 'employee/reviews/:id',
        loadComponent: () =>
          import('./features/employee/employee-review/employee-review.component').then(
            (m) => m.EmployeeReviewComponent,
          ),
      },
      {
        path: 'employee/feedback-requests',
        loadComponent: () =>
          import('./features/employee/feedback-requests/feedback-requests.component').then(
            (m) => m.FeedbackRequestsComponent,
          ),
      },
      {
        path: 'employee/feedback-requests/:id',
        loadComponent: () =>
          import('./features/employee/feedback-form/feedback-form.component').then(
            (m) => m.FeedbackFormComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'manager',
  },
];
