// GET/POST/PUT /api/localidades
export interface Localidad {
  idLocalidad?: number; // no se manda al crear
  nombreLocalidad: string; // letras, números y . ' - ( ) °, máx. 50
  provinciaLocalidad: string; // ídem
  partido?: string | null; // obligatorio al crear o editar; puede venir null en localidades viejas
}