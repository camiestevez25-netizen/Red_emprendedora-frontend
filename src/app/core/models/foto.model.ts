// GET /api/eventos/{id}/fotos y respuesta de POST
export interface Foto {
  idFoto: number;
  url: string; // link de Cloudinary
  fechaSubida: string;
  idEvento: number;
  idUsuario: number; // quién la subió
  nombreUsuario: string;
}
