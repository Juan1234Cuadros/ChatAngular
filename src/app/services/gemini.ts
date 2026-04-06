import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { environment } from '../../enviromentm/enviroments';

// --- Interfaces ---
interface PeticionGemini {
  contents: ContentGemini[];
  generationConfig?: {
    maxOutputTokens?: number;
    temperature?: number;
  };
  safetySettings?: SafetySetting[];
}

interface ContentGemini {
  role: 'user' | 'model';
  parts: PartGemini[];
}

interface PartGemini {
  text: string;
}

interface SafetySetting {
  category: string;
  threshold: string; // Corregido: era 'threshold'
}

interface RespuestaGemini {
  candidates: { // Corregido: es plural 'candidates'
    content: {
      parts: {
        text: string;
      }[];
    };
    finishReason: string;
  }[];
  usageMetadata: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

@Injectable({
  providedIn: 'root',
})
export class GeminiService {
  private http = inject(HttpClient);

  private apiUrl = environment.gemini.apiUrl;
  private apiKey = environment.gemini.apiKey;

  enviarMensaje(mensaje: string, historialPrevio: ContentGemini[] = []): Observable<string> {
    // 1. Verificación de seguridad
    if (!this.apiKey || this.apiKey === 'tu_api_key_gemini') {
      return throwError(() => new Error('La API Key de Gemini no está configurada.'));
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
    });

    // 2. Definición del contexto del sistema (System Instruction)
    // Nota: Gemini permite enviar esto como un rol 'user'/'model' inicial si no usas el endpoint de system_instruction
    const contenido: ContentGemini[] = [
      {
        role: 'user',
        parts: [{ text: "Eres un asistente virtual útil y amigable, responde siempre en español de manera concisa. Eres especialista en programación. Mantén un tono profesional pero cercano." }]
      },
      {
        role: 'model',
        parts: [{ text: '¡Entendido! Soy tu asistente experto en programación. ¿En qué puedo ayudarte hoy?' }]
      },
      ...historialPrevio,
      {
        role: 'user',
        parts: [{ text: mensaje }]
      }
      
    ];

    const configuracionesSeguridad: SafetySetting[] = [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' }
    ];

    const cuerpoPeticion: PeticionGemini = {
      contents: contenido,
      generationConfig: {
        maxOutputTokens: 800,
        temperature: 0.7
      },
      safetySettings: configuracionesSeguridad
    };

    // 3. Construcción de la URL (Asegúrate de que apiUrl incluya el método, ej: :generateContent)
    const urlCompleta = `${this.apiUrl}?key=${this.apiKey}`;

    return this.http.post<RespuestaGemini>(urlCompleta, cuerpoPeticion, { headers })
    .pipe(
      map(respuesta => {
        // Extraer el texto de forma segura
        if (respuesta.candidates && respuesta.candidates.length > 0) {
          const candidate = respuesta.candidates[0];
          if(candidate.content && candidate.content.parts && candidate.content.parts.length > 0) {
            let contenidoRespuesta = candidate.content.parts[0].text;

            //validacion por si la respuesta es erronea.
            if(candidate.finishReason === 'MAX_TOKENS') {
              contenidoRespuesta += "\n\nNota: La respuesta ha sido truncada debido a la limitación de tokens. Si necesitas más detalles, por favor haz una pregunta más específica o reduce el contexto proporcionado.";
            }
            return contenidoRespuesta; 
          }else {
            throw new Error('La respuesta de Gemini no contiene el formato esperado');
          }
        }else {
          throw new Error('Respuesta no contiene un formato esperado.');
        }
      }),
      catchError(error => {
        console.error('Error al comunicarse con gemini.', error?.error);
        let mensajeError = 'Error al conectarse con Gemini.'

        if (error.status === 400) {
          mensajeError = 'Error peticion invalida a Gemini, verifique la configuraion.'
        }else if (error.status === 403) {
          mensajeError = 'Error clave de api no valida o sin permisos'
        }else if (error.status === 429) {
          mensajeError = 'Has alcanzado el límite de solicitudes a Gemini, por favor espera un momento e intenta nuevamente.'
        }else if (error.status >= 500) {
          mensajeError = 'Error en el servidor de Gemini, por favor intenta nuevamente más tarde.'
        }
        return throwError(() => new Error(mensajeError));
      })
    )
  }

// función para convertir al formato de Gemini
convertirHistorialGemini(mensaje: any[]): ContentGemini[] {
  const historialConvertido: ContentGemini[] = mensaje.map(msg => {
    return {
      role: (msg.tipo === 'usuario' ? 'user' : 'model') as 'user' | 'model',
      parts: [{ text: msg.contenido }]
    };
  });

  if(historialConvertido.length>8){
    const ultimosMensajes = historialConvertido.slice(-8)

    if(ultimosMensajes.length>0 && ultimosMensajes[0].role==='model'){
      return ultimosMensajes.slice(1);
    }
    return ultimosMensajes;
  }
  return historialConvertido;
  }

  verificarConfiguracion(): boolean{
    const configuracionValida = !! (this.apiKey && this.apiKey !== 
    'tu_api_key_gemini' && this.apiUrl);
    return configuracionValida;
  }
}