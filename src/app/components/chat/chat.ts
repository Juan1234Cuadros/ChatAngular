import { AfterContentChecked, Component, ElementRef, inject, ViewChild, OnInit, OnDestroy, AfterViewChecked} from '@angular/core';
import { MensajeChat } from '../../../models/chat';
import { FormsModule } from '@angular/forms';
import { AuthServices } from '../../services/auth';
import { chatservice } from '../../services/chat';
import { Router } from '@angular/router';
import { User } from 'firebase/auth';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-chat',
  imports: [FormsModule],
  templateUrl: './chat.html',
  styleUrl: './chat.css',
})
export class Chat implements OnInit, OnDestroy, AfterViewChecked{
  private authService = inject(AuthServices)
  private chatService = inject(chatservice)
  private router = inject(Router)

  
  @ViewChild('messagesContainer') messagesContainer!:ElementRef
  @ViewChild('mensajeInput') mensajeInput!:ElementRef


  usuario: User | null = null;
  mensajes: MensajeChat[] =[]
  cargandoHistorial = false
  asistenteescribiendo = false
  enviandoMensaje = false
  mensajetexto=""
  mensajeError = "";


  private suscripciones : Subscription[] = []
  private debehecerScroll = true;

  private async verificarAutenticacion(): Promise<void>{
    console.log('ingreso a verificar autenticacion')
    this.usuario = this.authService.obtenerUsuario()

    if (!this.usuario){
      await this.router.navigate(['/auth'])
      throw new Error('Usuario no autenticado')
    }
  }

  private async inicializarChat(): Promise<void>{
    console.log('ingreso a inicializar chat')
    if (!this.usuario){
      return;
    }
    this.cargandoHistorial = true 
    try{
      console.log('antes del await')
     await this.chatService.IniciarlizarChat(this.usuario.uid)
     console.log('despues del await')
    }catch(error) {
      console.error('Error al inicializar el chat', error)
      throw error;
    }finally{
      this.cargandoHistorial = false;
    }
  }

  private suscribirseMensajes(): void{
    const subMensajes = this.chatService.mensajes$.subscribe( mensajes=> {
        this.mensajes = mensajes
        this.debehecerScroll = true;
    });

    const subMensajesAsis = this.chatService.asistenteRespondiendo$.subscribe( respondiendo => {
      this.asistenteescribiendo = respondiendo;
      if (respondiendo){
        this.debehecerScroll = true;
      }
    });

    this.suscripciones.push(subMensajes, subMensajesAsis)
  }

  async enviarmensaje (): Promise<void>{
    if (!this.mensajetexto.trim()){
      return;
    }

    this.mensajeError = "";
    this.enviandoMensaje = true;

    const texto = this.mensajetexto.trim();

    try{
      await this.chatService.enviarMensaje(texto);
      this.enfocarInput(); 
    }catch (error: any){
      console.error('Error al enviar mensaje')

      this.mensajeError = error.message || 'Error al enviar el mensaje'
      this.mensajetexto = texto;
    }finally{
      this.enviandoMensaje = false;
    }
  }

  MantenerTeclaPresionada(event: KeyboardEvent){
    if (event.key === "Enter" && !event.shiftKey){
      event.preventDefault();
      this.enviarmensaje();
    }
  }

  async CerrarSesion(): Promise<void>{
    try{
      this.chatService.limpiarChat();

      await this.authService.CerrarSesion()
      await this.router.navigate(['/auth'])

    } catch (error) {
      console.error('Error al cerrar sesion', error)
      this.mensajeError = 'Error al cerrar sesion. Por favor, intente nuevamente.'
      throw error;

    }
  }
  
  private scrollhaciaabajo():void{
    try{
      if (this.messagesContainer && this.messagesContainer.nativeElement){
        const container = this.messagesContainer.nativeElement;
        container.scrollTop = container.scrollHeight;
      } 
    }catch(error){
      console.error("Error al hacer scroll hacia abajo:");
    }
  }

  ngAfterViewChecked():void{
    if (this.debehecerScroll){
      this.scrollhaciaabajo()
      this.debehecerScroll = false
    }  
  }

  trackBymensaje(index: number, mensaje:MensajeChat){
    return mensaje.id || `${mensaje.tipo}-${mensaje.fechaEnvio.getTime()}`
  }

  formatearMensajeAsistente(contenido: string){
    return contenido.replace(/\ng/, '<br>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
  }

  formatearHora(fecha: Date): string{
    return fecha.toLocaleDateString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  manejoErrorImagen(evento: any): void{
    evento.target.src = 'https://www.shutterstock.com/image-vector/fat-fluffy-hare-overeating-problem-260nw-2255299779.jpg';
  }

  private enfocarInput(): void{
    setTimeout(() => {
      if (this.mensajeInput && this.mensajeInput.nativeElement){
        this.mensajeInput.nativeElement.focus();
      }
    }, 100);
  }

  async ngOnInit(): Promise<void>{
    try {
      await this.verificarAutenticacion();
      await this.inicializarChat();
      this.suscribirseMensajes();

    }catch(error){
      console.error('Error en la inicializacion del chat', error)
      this.mensajeError = 'Error al cargar el historial de mensajes. Por favor, intente nuevamente.'
      throw error;
    }
  }

  ngOnDestroy(): void{
    this.suscripciones.forEach(sub => sub.unsubscribe());
  }
}