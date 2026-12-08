(() => {
  const API = 'http://127.0.0.1:5000';
  const sessionKey = 'espe_api_session';

  const session = () => { try { return JSON.parse(localStorage.getItem(sessionKey)); } catch (_) { return null; } };
  const saveSession = value => localStorage.setItem(sessionKey, JSON.stringify(value));
  const clearSession = () => localStorage.removeItem(sessionKey);

  function toast(message, type = 'success') {
    let box = document.querySelector('.toast-box');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toast-box';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    const item = document.createElement('div');
    item.className = `toast ${type}`;
    item.textContent = message;
    box.appendChild(item);
    setTimeout(() => item.remove(), 4000);
  }

  async function api(path, options = {}) {
    const current = session();
    const headers = new Headers(options.headers || {});
    if (current?.token) headers.set('Authorization', `Bearer ${current.token}`);
    if (!(options.body instanceof FormData) && options.body) headers.set('Content-Type', 'application/json');
    const response = await fetch(API + path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || data.message || `Error ${response.status}`);
    return data;
  }

  async function loadCategories(selectIds) {
    try {
      const categories = await api('/api/categories');
      selectIds.forEach(id => {
        const select = document.querySelector(id);
        if (!select) return;
        const selected = select.value;
        const isAll = [...select.options].some(option => option.value === 'Todas' || option.value === 'Todos');
        if (!isAll) {
          [...select.options].filter(option => option.value).forEach(option => option.remove());
        } else {
          [...select.options].forEach((option, index) => { if (index > 0) option.remove(); });
        }
        categories.forEach(category => {
          const option = document.createElement('option');
          option.value = category.nombre;
          option.textContent = category.nombre;
          select.appendChild(option);
        });
        if ([...select.options].some(option => option.value === selected)) select.value = selected;
      });
    } catch (error) { toast(error.message, 'error'); }
  }

  document.addEventListener('submit', async event => {
    const form = event.target;

    if (form.matches('.auth-grid form[action="#"]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const names = document.querySelector('#nombres')?.value.trim();
      const identificacion = document.querySelector('#cedula')?.value.trim();
      const correo = document.querySelector('#correo')?.value.trim();
      const password = document.querySelector('#password')?.value;
      const confirmar = document.querySelector('#confirmar')?.value;
      if (password !== confirmar) { toast('Las contraseñas no coinciden.', 'error'); return; }
      try {
        await api('/api/users/register', { method: 'POST', body: JSON.stringify({ nombre: names, identificacion, correo, password, rol: 'comunidad' }) });
        toast('Cuenta creada correctamente. Ahora puedes iniciar sesión.', 'success');
        form.reset();
      } catch (error) { toast(error.message, 'error'); }
      return;
    }

    if (form.querySelector('#titulo') && form.querySelector('#categoria')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = new FormData(form);
      const current = session();
      if (!current) { toast('Inicia sesión antes de registrar un reporte.', 'error'); setTimeout(() => location.href = 'cuentas.html', 900); return; }
      try {
        const result = await api('/api/reports', { method: 'POST', body: JSON.stringify({
          tipo: data.get('tipo') || 'perdido', categoria: data.get('categoria'), titulo: data.get('titulo'),
          fecha: data.get('fecha'), zona: data.get('zona'), descripcion: data.get('descripcion'),
          detalles_privados: data.get('detalles') || ''
        }) });
        toast(`Reporte ${result.id} registrado correctamente.`);
        setTimeout(() => location.href = 'busqueda.html', 700);
      } catch (error) { toast(error.message, 'error'); }
      return;
    }

    if (form.closest('.claim-grid')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const current = session();
      if (!current) { toast('Inicia sesión antes de presentar una reclamación.', 'error'); setTimeout(() => location.href = 'cuentas.html', 900); return; }
      const params = new URLSearchParams(location.search);
      let reportId = params.get('id') || document.querySelector('.meta-id')?.textContent.trim() || 'OBJ-2041';
      if (reportId.includes('#')) reportId = reportId.replace('#', '');
      const data = new FormData(form);
      try {
        const result = await api('/api/claims', { method: 'POST', body: JSON.stringify({
          report_id: reportId, motivo: data.get('motivo'), descripcion: data.get('descripcion-reclamo'),
          identificador: data.get('documento')
        }) });
        const evidence = form.querySelector('#evidencia')?.files[0];
        if (evidence) {
          const evidenceData = new FormData();
          evidenceData.append('file', evidence);
          await api(`/api/claims/${result.id}/evidence`, { method: 'POST', body: evidenceData });
        }
        toast(`Reclamación ${result.id} enviada correctamente.`);
        setTimeout(() => location.href = 'seguimiento.html', 700);
      } catch (error) { toast(error.message, 'error'); }
    }
  }, true);

  const loginButton = document.querySelector('.login-box .btn-primary');
  loginButton?.addEventListener('click', async event => {
    event.preventDefault();
    const correo = document.querySelector('#login-email')?.value.trim();
    const password = document.querySelector('#login-pass')?.value;
    try {
      const result = await api('/api/users/login', { method: 'POST', body: JSON.stringify({ correo, password }) });
      saveSession(result);
      toast(`Sesión iniciada como ${result.user.nombre}.`);
      if (result.user.rol === 'seguridad') setTimeout(() => location.href = 'gestion.html', 700);
      else if (result.user.rol === 'administrador') setTimeout(() => location.href = 'auditoria.html', 700);
      else setTimeout(() => location.href = 'registro.html', 700);
    } catch (error) { toast(error.message, 'error'); }
  });

  if (document.querySelector('.search-layout')) {
    loadCategories(['#categoria']);
    const render = async () => {
      const type = document.querySelector('#tipo')?.value;
      const category = document.querySelector('#categoria')?.value;
      const zone = document.querySelector('#zona')?.value;
      const q = document.querySelector('#palabra')?.value || document.querySelector('.search-inline input')?.value || '';
      const params = new URLSearchParams();
      if (type && type !== 'Todos') params.set('tipo', type === 'Objeto perdido' ? 'perdido' : 'encontrado');
      if (category && category !== 'Todas') params.set('categoria', category);
      if (zone && zone !== 'Todos') params.set('zona', zone);
      if (q.trim()) params.set('q', q.trim());
      try {
        const reports = await api('/api/reports?' + params);
        document.querySelectorAll('.result-card').forEach(card => card.remove());
        const column = document.querySelector('.results-column');
        const summary = document.querySelector('.result-summary .status');
        if (summary) summary.textContent = `${reports.length} coincidencias`;
        reports.forEach(report => {
          const article = document.createElement('article');
          article.className = 'panel result-card';
          article.innerHTML = `<div class="result-visual">${report.titulo.charAt(0).toUpperCase()}</div>
            <div class="result-body"><div class="result-meta"><span class="tag ${report.tipo === 'encontrado' ? 'tag-green' : 'tag-blue'}">${report.tipo === 'encontrado' ? 'Encontrado' : 'Perdido'}</span><span class="meta-id">${report.id}</span></div>
            <h3>${report.titulo}</h3><p>${report.descripcion}</p><div class="tags-row"><span>${report.categoria}</span><span>${report.zona}</span><span>${report.fecha}</span></div></div>
            <a class="btn btn-secondary" href="reclamaciones.html?id=${encodeURIComponent(report.id)}">Ver detalle</a>`;
          column.appendChild(article);
        });
      } catch (error) { toast(error.message, 'error'); }
    };
    render();
    document.querySelector('.filter-stack .btn-primary')?.addEventListener('click', render);
    document.querySelector('.search-inline .btn')?.addEventListener('click', render);
  }

  if (document.querySelector('.audit-table')) {
    api('/api/audit').then(rows => {
      const table = document.querySelector('.audit-table tbody');
      if (!table) return;
      table.innerHTML = rows.map(row => `<tr><td>${row.created_at}</td><td>${row.usuario || 'Sistema'}</td><td>${row.evento}</td><td>${row.resultado}</td></tr>`).join('');
    }).catch(() => {});
  }

  if (document.querySelector('.dashboard-grid')) {
    const params = new URLSearchParams(location.search);
    const reportId = params.get('id');
    if (reportId) {
      api(`/api/reports/${reportId}/tracking`).then(data => {
        const report = data.report;
        document.querySelectorAll('.report-main strong').forEach((element, index) => {
          if (index === 0) element.textContent = `#${report.id}`;
        });
      }).catch(() => {});
    }
  }

  window.espeApi = { api, session, clearSession, toast };
})();
