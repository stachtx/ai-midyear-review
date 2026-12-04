import { Service } from '@angular/core';

@Service()
export class FormResponseService {
  private readonly apiUrl = 'http://localhost:3001/responses';
}
