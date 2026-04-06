import { inject, Injectable } from '@angular/core';
import { MensajeChat } from '../../models/chat';
import { AuthServices } from './auth';
import { FirebaseService } from './firebase';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { GeminiService } from './gemini';


@Injectable({
  providedIn: 'root',
})


export class chatservice {
  private authService= inject(AuthServices)
  private FirebaseService = inject(FirebaseService)
  private geminiService = inject(GeminiService)

  private mensajeSubject = new BehaviorSubject<MensajeChat[]>([]);
  public mensajes$ = this.mensajeSubject.asObservable();

  private cargandoHistorial = false;

  private asistenteRespondiendo = new BehaviorSubject<boolean>(false);
  public asistenteRespondiendo$ = this.asistenteRespondiendo.asObservable
  ();
  
  async IniciarlizarChat(usuarioID:string): Promise<void>{
    if(this.cargandoHistorial){
      return;
    }
    this.cargandoHistorial = true;
    try{
      this.FirebaseService.obtenerMensajesUsuario(usuarioID).subscribe({
        next : (mensajes)=>{
          //actualizando en BehaviorRubject
          this.mensajeSubject.next(mensajes)
          this.cargandoHistorial=false;
        },
        error:(error)=>{
          console.log('Error al cargar historial', error)
          this.cargandoHistorial=false;
          //cargar con una lista vacia el BahaviorSubject
          this.mensajeSubject.next([]);
        }
      })
    }catch(error){
      console.error('Error al cargar el historial de mensajes', error)
      this.cargandoHistorial=false;
      this.mensajeSubject.next([]);
      throw error;

    }
  }

  async enviarMensaje( contenidoMensaje: string,): Promise<void>{
    const usuarioactual = this.authService.obtenerUsuario();
    if(!usuarioactual){
      console.error('Usuario no autenticado')
      throw new Error('Usuario no autenticado')
    }

    if(!contenidoMensaje.trim()){
      return;
    }

    const mensajeUsuario: MensajeChat = {
      usuarioId: usuarioactual.uid,
      contenido: contenidoMensaje.trim(),
      fechaEnvio: new Date(),
      estado: 'enviado',
      tipo: 'usuario',
    }

    try {
    const mensajeDelUsuario = this.mensajeSubject.value;
    const nuevoMensajeUsuario = [...mensajeDelUsuario, mensajeUsuario]
    this.mensajeSubject.next(nuevoMensajeUsuario)

    try { 
      await this.FirebaseService.guardarMensaje(mensajeUsuario)
    }catch(firestoreError){
      console.error('Error al guardar el mensaje del usuario en Firestore', firestoreError)
    }

    this.asistenteRespondiendo.next(true)

    const mensajesActuales = this.mensajeSubject.value;

    const historialParaGemini = this.geminiService.convertirHistorialGemini(
      mensajesActuales.slice(-6)
    );

    const respuestaDelAsistente = await firstValueFrom(
      this.geminiService.enviarMensaje(contenidoMensaje, historialParaGemini).pipe(
    )
  )


    const mensajeAsistente: MensajeChat = {
      usuarioId: usuarioactual.uid,
      contenido: respuestaDelAsistente,
      fechaEnvio: new Date(),
      estado: 'enviado',
      tipo: 'asistente',

    };

    const mensajesActualizados = this.mensajeSubject.value
    const nuevoMensajeEnconrtradoAsis = [...mensajesActualizados, mensajeAsistente]
    this.mensajeSubject.next(nuevoMensajeEnconrtradoAsis);

    try{
      await this.FirebaseService.guardarMensaje(mensajeAsistente)
    }catch (firestoreError){
      console.error('error al guardar el mensaje del asistente', firestoreError)
    }

    } catch(error){
      console.error('Error al procesar el mensaje', error)

      const mensajeError: MensajeChat = {
        usuarioId: usuarioactual.uid,
        contenido: 'Error al procesar el mensaje',
        fechaEnvio: new Date(),
        estado: 'error',
        tipo: 'asistente',

      };

      try { 
        await this.FirebaseService.guardarMensaje(mensajeError)
      } catch (saveError){
        console.error('Error al guardar el mensaje de error en Firestore', saveError)
      }

      const mensajeActual = this.mensajeSubject.value;
      this.mensajeSubject.next([...mensajeActual, mensajeError])

      throw error;
    } finally{
      this.asistenteRespondiendo.next(false)
    }
  }

  limpiarChat(): void {
    this.mensajeSubject.next([]);
  }

  obtenerMensajes(): MensajeChat[] {
    return this.mensajeSubject.value
  }

}