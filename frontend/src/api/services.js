import { request } from './client.js';

// MS1 · Cuentas: registro, autenticación, roles y administración (RF-01, RF-02, RF-016, RF-017, RF-018)
export const cuentas = {
  registrar: datos => request('/api/users/register', { method: 'POST', body: datos }),
  verificarCorreo: (correo, codigo) => request('/api/users/verify', { method: 'POST', body: { correo, codigo } }),
  reenviarCodigo: correo => request('/api/users/resend-code', { method: 'POST', body: { correo } }),
  iniciarSesion: (correo, password) => request('/api/users/login', { method: 'POST', body: { correo, password } }),
  listarUsuarios: () => request('/api/admin/users'),
  cambiarRol: (userId, rol) => request(`/api/users/${userId}/role`, { method: 'POST', body: { rol } }),
  resumen: () => request('/api/admin/summary'),
  reportesGestion: () => request('/api/admin/reports'),
  auditoria: () => request('/api/audit')
};


// MS2 · Reportes: categorías, registro y búsqueda de objetos (RF-03, RF-04, RF-05)
export const reportes = {
  categorias: () => request('/api/categories'),
  crearCategoria: nombre => request('/api/categories', { method: 'POST', body: { nombre } }),
  registrar: datos => request('/api/reports', { method: 'POST', body: datos }),
  buscar: filtros => request('/api/reports', { query: filtros }),
  obtener: id => request(`/api/reports/${encodeURIComponent(id)}`)
};

// MS3 · Casos: reclamaciones, evidencias, custodia, entregas y seguimiento (RF-08 a RF-015)
export const casos = {
  reclamar: datos => request('/api/claims', { method: 'POST', body: datos }),
  adjuntarEvidencia: (claimId, archivo) => {
    const form = new FormData();
    form.append('file', archivo);
    return request(`/api/claims/${encodeURIComponent(claimId)}/evidence`, { method: 'POST', body: form });
  },
  listarReclamaciones: () => request('/api/claims'),
  revisar: (claimId, estado) => request(`/api/claims/${encodeURIComponent(claimId)}/review`, { method: 'POST', body: { estado } }),
  registrarCustodia: (reportId, datos) => request(`/api/reports/${encodeURIComponent(reportId)}/custody`, { method: 'POST', body: datos }),
  entregar: datos => request('/api/deliveries', { method: 'POST', body: datos }),
  seguimiento: reportId => request(`/api/reports/${encodeURIComponent(reportId)}/tracking`)
};
