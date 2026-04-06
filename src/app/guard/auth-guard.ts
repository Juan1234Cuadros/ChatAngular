import { inject, Injectable } from '@angular/core';
import { CanActivate, CanActivateFn, Router } from '@angular/router';
import { AuthServices } from '../services/auth';
import { map, tap } from 'rxjs/operators';
import { Observable } from 'rxjs/internal/Observable';


@Injectable({
  providedIn: 'root',
})

export class authGuard implements CanActivate{

  private authService = inject(AuthServices);
  private router = inject(Router)

  canActivate(): Observable <boolean> {
    return this.authService.estaAuntenticado$.pipe(
      tap(estaAutenticado => {
        if (!estaAutenticado) {
          console.log("error acceso denagado")
          this.router.navigate(['/auth']);
        }else{
          console.log("acceso permitido")
        }
      }
    ),
    map(estaAutenticado => estaAutenticado)
  )
  }

}