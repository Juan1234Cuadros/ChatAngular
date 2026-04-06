import { Component, inject } from '@angular/core';
import { AuthServices } from '../../services/auth';
import { Router } from '@angular/router';


@Component({
  selector: 'app-auth',
  imports: [],
  templateUrl: './auth.html',
  styleUrl: './auth.css',
})
export class Auth {
  autenticando = false
  mensajeError = ""
  //inyeccion de dependencias
  private authService = inject(AuthServices)
  private router = inject(Router)

  //funcion que revisa la autenticacion de google
  async iniciarSesionConGoogle(): Promise<void> {
    this.autenticando = true
    this.mensajeError = ""

    try {
      //vamos a simular un usuario ya creado
      //let usuario = null
      //usuario = await new Promise((resolve) => {
        //setTimeout(() => resolve({ nombre: `usuario de prueba` }), 1000)
      //})
      const usuario = await this.authService.IniciarSesion()

      if (usuario) {
        await this.router.navigate(['/chat'])
      } else {
        this.mensajeError = "Erro al autenticar con Google"
        console.error("Error al autenticar con Google")
      }

    } catch (error: any) {
      if (error.code == "auth/popup-closed-by-user") {
        console.error("ERROR:Cerraste la ventana emergente de autenticación")
      } else if (error.code === "auth/popup-blocked") {
        console.error("Ventana emergente bloqueada por el navegador")
      } else if (error.code === "auth/network-request-failed") {
        console.error("ERROR:Problemas de conexión a internet")
      }
    }
    finally {
      this.autenticando = false
    }
  }
  ngOnInit(): void {
  this.authService.estaAuntenticado$.subscribe(autenticado =>{
      if(autenticado){
        this.router.navigate(['/chat'])
      }
    }
  )
   }
}