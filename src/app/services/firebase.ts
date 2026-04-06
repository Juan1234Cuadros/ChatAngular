import { Injectable, Query, inject } from '@angular/core';
import { Firestore, Timestamp, DocumentData, collection, addDoc, query, QuerySnapshot, where, onSnapshot } from '@angular/fire/firestore';
import { MensajeChat, ConversacionChat } from '../../models/chat';
import { Observable,  } from 'rxjs';



@Injectable({
  providedIn: 'root',
})
export class FirebaseService {
  private firestore = inject(Firestore)

  //funcion para guardar el mensaje
  async guardarMensaje(mensaje: MensajeChat): Promise<void> {
    try {
      console.log('Guardando mensaje:', mensaje);
      //revisar si viene sin usuario ID
      if (!mensaje.usuarioId) {
        throw new Error('Usuario Id es Requerido');
      } else if (!mensaje.contenido) {
        throw new Error('Contenido es Requerido');
      }
      else if (!mensaje.tipo) {
        throw new Error('Tipo es Requerido');
      }

      const coleccionMensajes = collection(this.firestore, 'mensajes')
      //prepara el mensaje
      const mensajeGuardar = {
        usuarioId: mensaje.usuarioId,
        contenido: mensaje.contenido,
        tipo: mensaje.tipo,
        estado: mensaje.estado,
        //fecha es de tipo timestamp y necesito pasarla a date
        fechaEnvio: Timestamp.fromDate(mensaje.fechaEnvio)
      };

      //añadir mensaje a la collecion, generar un documento en la coletion
      const docRef = await addDoc(coleccionMensajes, mensajeGuardar)

    } catch (error: any) {
      console.error('❌Error al guardar el mensaje en FireStore')
      console.error('error details', {
        mensaje: error.message,
        code: error.code,
        stack: error.stack
      })
    }
  }
  //filtrar que los mensajes que se muestran sean los del usuario autenticado
  obtenerMensajesUsuario(usuarioID: string): Observable<MensajeChat[]> {
    return new Observable(observer => {
      const consulta = query(
        collection(this.firestore, 'mensajes'),
        where('usuarioId', "==", usuarioID)
      )
      const unSubscribe = onSnapshot(
        consulta,
        (snapshot: QuerySnapshot<DocumentData>) => {
          const mensajes: MensajeChat[] = snapshot.docs.map(doc => {
            const data = doc.data();
            return{
              id: doc.id,
              usuarioId : data['usuarioId'],
              contenido: data['contenido'],
              estado: data['estado'],
              tipo:data['tipo'],
              fechaEnvio:data['fechaEnvio'].toDate()
            } as MensajeChat;
            
          })
          //ordenar los mensajes desde el mas reciente al mas antigui.
          mensajes.sort((a, b)=> a.fechaEnvio.getTime() - b.fechaEnvio.getTime())

          observer.next(mensajes);
        },error=>{
          console.error('Error al escuchar los mensajes')
          observer.error(error);
        }
      
      );
      //se retorna una desubscripcion al servicio
      return()=>{
        unSubscribe()
      }
    });
    //Gestionar obtener el id del usuario por medio de un mensaje







  }
  //configurar el listener para que funciona en tiempo real snapchat


  //guardar conversacion
  async guardarConversacion(conversacion: ConversacionChat):Promise<void>{
    try{
      const collecionConversaciones = collection(this.firestore, 'conversaciones');
    const conversacionParaGuardar={
      ...conversacion,
      fechaCreacion:Timestamp.fromDate(conversacion.fechaCreacion),
      ultimaActividad:Timestamp.fromDate(conversacion.ultimaActividad),
      //conversion de la fecha envio del mesajechat 
      mensajes:conversacion.mensajes.map(mensaje =>({
        ...mensaje,
        fechaEnvio:Timestamp.fromDate(mensaje.fechaEnvio)
      }))
      



    };
    await addDoc(collecionConversaciones,conversacionParaGuardar)
    } catch (error){
      console.error('Error al guardar la conversacion', error)
      throw error;
    };
  }
}