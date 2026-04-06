export interface Usuario {
    uid: string;
    nombre?: string;
    email: string;
    fotoURL?: string;
    fechaCreacion: Date;
    ultimaConexion: Date;
}