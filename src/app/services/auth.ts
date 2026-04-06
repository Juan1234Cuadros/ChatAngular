import { inject, Injectable } from '@angular/core';
import { Auth, user, User } from '@angular/fire/auth';
import { map } from 'rxjs';
import { Usuario } from '../../models/usuario';
import { GoogleAuthProvider } from 'firebase/auth';
import { signInWithPopup } from 'firebase/auth';


@Injectable({
  providedIn: 'root',
})
export class AuthServices {

  private auth = inject(Auth)

  //variable dde tipo observable
  ususario$ = user(this.auth)

  //variable que devuelve true si el usuario esta autenticado 
  estaAuntenticado$ = this.ususario$.pipe(
    map(usuario => !!usuario)
  )

  //funcion asincrona que permite el inicio de sesion
  async IniciarSesion(): Promise<Usuario | null> {
    try {
      const proovedor = new GoogleAuthProvider();

      //controladores
      proovedor.addScope('email')
      proovedor.addScope('profile')
      console.log('antes')
      const resultado = await signInWithPopup(this.auth, proovedor)
      console.log('despues')
      const usuarioFirebase = resultado.user

      if (usuarioFirebase) {
        const usuario: Usuario = {
          uid: usuarioFirebase.uid,
          nombre: usuarioFirebase.displayName || 'usuario sin Nombre',
          email: usuarioFirebase.email || '',
          fotoURL: usuarioFirebase.photoURL ?? '',
          fechaCreacion: new Date,
          ultimaConexion: new Date
        }
        return usuario;
      }
      return null;
    } catch (error) {
      console.error('❌ error en la autenticacion')
      throw error

    }
  }

  obtenerUsuario(): User | null {
    return this.auth.currentUser
  }

  // 👇 NUEVO METODO (SOLUCION AL ERROR)
  async obtenerUsuarioAsync(): Promise<User> {
    return new Promise((resolve, reject) => {
      const sub = this.ususario$.subscribe(user => {
        if (user) {
          resolve(user);
          sub.unsubscribe();
        }
      });

      setTimeout(() => {
        reject('Usuario no disponible');
        sub.unsubscribe();
      }, 5000);
    });
  }

  //cerrarSesion

  async CerrarSesion(): Promise<void> {
    try {
      await this.auth.signOut()
    } catch (error) {
      console.error('Error al cerrar sesion', error)
      throw error;
    }
  }

}