// Zonas del campus matriz (restricción 3.1 del documento: alcance inicial al campus matriz).
export const ZONAS = [
  'Bloque A', 'Bloque B', 'Bloque C', 'Bloque D', 'Laboratorios', 'Biblioteca',
  'Bar / cafetería', 'Coliseo y canchas', 'Parqueaderos', 'Garita principal', 'Otro lugar del campus'
];

export const ROLES = {
  comunidad: 'Comunidad universitaria',
  seguridad: 'Personal de Seguridad',
  administrador: 'Administrador del sistema'
};

// Estados de reportes (alcance 4.1) y de reclamaciones (RF-011).
export const ESTADOS = {
  nuevo: { label: 'Nuevo', tone: 'blue' },
  en_revision: { label: 'En revisión', tone: 'gold' },
  aprobada: { label: 'Reclamación aprobada', tone: 'green' },
  rechazada: { label: 'Rechazada', tone: 'red' },
  bajo_custodia: { label: 'Bajo custodia', tone: 'teal' },
  devuelto: { label: 'Devuelto', tone: 'gray' }
};

export const ESTADOS_RECLAMO = {
  en_revision: { label: 'En revisión', tone: 'gold' },
  aprobada: { label: 'Aprobada', tone: 'green' },
  rechazada: { label: 'Rechazada', tone: 'red' }
};

export const MOTIVOS_RECLAMO = [
  'Identifico el objeto como propio',
  'El objeto pertenece a un familiar o compañero que me autorizó',
  'Reconozco el objeto por su número de serie o identificador',
  'Otro motivo'
];

// Política 3.4: solo imágenes (y PDF para documentos de respaldo) de hasta 2 MB.
export const EVIDENCIA_MAX_BYTES = 2 * 1024 * 1024;
export const EVIDENCIA_EXTENSIONES = ['.jpg', '.jpeg', '.png', '.pdf'];

export function formatearFecha(valor, conHora = false) {
  if (!valor) return '—';
  const fecha = new Date(valor.length === 10 ? `${valor}T00:00:00` : valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleString('es-EC', conHora
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' });
}

export const hoy = () => new Date().toISOString().slice(0, 10);
