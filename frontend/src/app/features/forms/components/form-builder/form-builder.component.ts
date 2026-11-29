import { Component } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { FormControl, Validators } from '@angular/forms';
import { inject } from '@angular/core';
import { FormType} from '../../../../core/models/review-form.model';

@Component({
  imports: [],
  selector: 'app-form-builder',
  styleUrl: './form-builder.component.scss',
  templateUrl: './form-builder.component.html',
})
export class FormBuilderComponent {
  private readonly fb = inject(FormBuilder);
  readonly reviewForm = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    formType: ['performance_review', Validators.required],
  });
}
