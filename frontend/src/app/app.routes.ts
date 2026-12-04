import { Routes } from '@angular/router';
import {
  ReviewAssignmentCreateComponent
} from './features/reviews/components/review-assignment-create/review-assignment-create.component';
import {
  ManagerReviewListComponent
} from './features/reviews/components/manager-review-list/manager-review-list.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'manager/forms/new',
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
    component: ReviewAssignmentCreateComponent,
  },
  {
    path: 'manager/reviews',
    component: ManagerReviewListComponent,
  },
  {
    path: '**',
    redirectTo: 'manager/forms/new',
  },
];
