import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { DemoSessionService } from '../services/demo-session.service';

export const demoUserInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(DemoSessionService);
  const user = session.currentUser();

  if (!user || !req.url.startsWith('http://localhost:3001/')) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        'x-demo-user-id': user.id,
      },
    }),
  );
};
