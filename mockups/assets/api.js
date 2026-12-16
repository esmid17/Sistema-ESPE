(() => {
  const host = location.hostname || '127.0.0.1';
  const scheme = location.protocol === 'file:' ? 'http:' : location.protocol;
  const serviceUrls = {
    gateway: `${scheme}//${host}:5000`,
    accounts: `${scheme}//${host}:5001`,
    reports: `${scheme}//${host}:5002`,
    cases: `${scheme}//${host}:5003`
  };
  const sessionKey = 'espe_api_session';
  const session = () => {
    try { return JSON.parse(localStorage.getItem(sessionKey)); }
    catch (_) { return null; }
  };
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

  function serviceFor(path) {
    if (/^\/api\/(users|admin|audit)(\/|$)/.test(path)) return 'accounts';
    if (/^\/api\/(claims|deliveries)(\/|$)/.test(path) || /\/(tracking|custody)$/.test(path)) return 'cases';
    if (/^\/api\/(reports|categories)(\/|$)/.test(path)) return 'reports';
    return 'gateway';
  }

  async function api(path, options = {}) {
    const current = session();
    const headers = new Headers(options.headers || {});
    if (current?.token) headers.set('Authorization', `Bearer ${current.token}`);
    if (!(options.body instanceof FormData) && options.body) headers.set('Content-Type', 'application/json');
    const response = await fetch(serviceUrls[serviceFor(path)] + path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || data.message || `Error ${response.status}`);
    return data;
  }

  function setText(selector, value) {
    const element = document.querySelector(selector);
    if (element) element.textContent = value == null ? '' : String(value);
  }

  function addOption(select, value, label) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
  }

  async function loadCategories(selectIds) {
    try {
      const categories = await api('/api/categories');
      selectIds.forEach(id => {
        const select = document.querySelector(id);
        if (!select) return;
        const selected = select.value;
        [...select.options].slice(1).forEach(option => option.remove());
        categories.forEach(category => addOption(select, category.nombre, category.nombre));
        if ([...select.options].some(option => option.value === selected)) select.value = selected;
      });
    } catch (error) {
      toast(`No se pudieron cargar las categorías: ${error.message}`, 'error');
    }
  }

  function renderReports(reports) {
    const column = document.querySelector('.results-column');
    if (!column) return;
    column.querySelectorAll('.result-card, .empty-results').forEach(element => element.remove());
    const summary = document.querySelector('.result-summary .status');
    if (summary) summary.textContent = `${reports.length} coincidencias`;
    if (!reports.length) {
      const empty = document.createElement('p');
      empty.className = 'panel empty-results';
      empty.textContent = 'No se encontraron reportes con esos filtros.';
      column.appendChild(empty);
      return;
    }
    reports.forEach(report => {
      const article = document.createElement('article');
      article.className = 'panel result-card';
      const visual = document.createElement('div');
      visual.className = 'result-visual';
      visual.textContent = report.titulo.charAt(0).toUpperCase();
      const body = document.createElement('div');
      body.className = 'result-body';
      const metadata = document.createElement('div');
      metadata.className = 'result-meta';
      const tag = document.createElement('span');
      tag.className = `tag ${report.tipo === 'encontrado' ? 'tag-green' : 'tag-blue'}`;
      tag.textContent = report.tipo === 'encontrado' ? 'Encontrado' : 'Perdido';
      const id = document.createElement('span');
      id.className = 'meta-id';
      id.textContent = report.id;
      metadata.append(tag, id);
      const title = document.createElement('h3');
      title.textContent = report.titulo;
      const description = document.createElement('p');
      description.textContent = report.descripcion;
      const tags = document.createElement('div');
      tags.className = 'tags-row';
      [report.categoria, report.zona, report.fecha].forEach(value => {
        const item = document.createElement('span');
        item.textContent = value;
        tags.appendChild(item);
      });
      body.append(metadata, title, description, tags);
      const link = document.createElement('a');
      link.className = 'btn btn-secondary';
      link.href = `04-reclamaciones.html?id=${encodeURIComponent(report.id)}`;
      link.textContent = 'Ver detalle';
      article.append(visual, body, link);
      column.appendChild(article);
    });
  }

  async function searchReports() {
    const params = new URLSearchParams();
    const type = document.querySelector('#tipo')?.value;
    const category = document.querySelector('#categoria')?.value;
    const zone = document.querySelector('#zona')?.value;
    const date = document.querySelector('#fecha')?.value;
    const query = document.querySelector('.search-inline input')?.value
      || document.querySelector('#palabra')?.value || '';
    if (type && type !== 'Todos') params.set('tipo', type === 'Objeto perdido' ? 'perdido' : 'encontrado');
    if (category && category !== 'Todas') params.set('categoria', category);
    if (zone && zone !== 'Todos') params.set('zona', zone);
    if (date) params.set('fecha', date);
    if (query.trim()) params.set('q', query.trim());
    try {
      renderReports(await api(`/api/reports?${params}`));
    } catch (error) {
      toast(`No se pudieron buscar reportes: ${error.message}`, 'error');
    }
  }

  document.addEventListener('submit', async event => {
    const form = event.target;

    if (form.matches('.auth-grid form.register-form')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const password = form.querySelector('#password').value;
      if (password !== form.querySelector('#confirmar').value) {
        toast('Las contraseñas no coinciden.', 'error');
        return;
      }
      try {
        await api('/api/users/register', {
          method: 'POST',
          body: JSON.stringify({
            nombre: form.querySelector('#nombres').value.trim(),
            identificacion: form.querySelector('#cedula').value.trim(),
            correo: form.querySelector('#correo').value.trim(),
            password
          })
        });
        toast('Cuenta creada correctamente. Ya puedes iniciar sesión.');
        form.reset();
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }

    if (form.matches('.login-form')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      try {
        const result = await api('/api/users/login', {
          method: 'POST',
          body: JSON.stringify({
            correo: form.querySelector('#login-email').value.trim(),
            password: form.querySelector('#login-pass').value
          })
        });
        saveSession(result);
        toast(`Sesión iniciada como ${result.user.nombre}.`);
        const destination = {
          seguridad: '06-gestion-seguridad.html',
          administrador: '07-administracion-auditoria.html',
          comunidad: '02-registro-objeto.html'
        }[result.user.rol] || '02-registro-objeto.html';
        setTimeout(() => { location.href = destination; }, 700);
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }

    if (form.querySelector('#titulo') && form.querySelector('#categoria')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = new FormData(form);
      if (!session()) {
        toast('Inicia sesión antes de registrar un reporte.', 'error');
        setTimeout(() => { location.href = '01-cuentas.html'; }, 800);
        return;
      }
      try {
        const result = await api('/api/reports', {
          method: 'POST',
          body: JSON.stringify({
            tipo: data.get('tipo'),
            categoria: data.get('categoria'),
            titulo: data.get('titulo'),
            fecha: data.get('fecha'),
            zona: data.get('zona'),
            descripcion: data.get('descripcion'),
            detalles_privados: data.get('detalles') || ''
          })
        });
        toast(`Reporte ${result.id} registrado correctamente.`);
        setTimeout(() => { location.href = '03-busqueda.html'; }, 700);
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }

    if (form.matches('.claim-grid form')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const current = session();
      if (!current) {
        toast('Inicia sesión antes de presentar una reclamación.', 'error');
        setTimeout(() => { location.href = '01-cuentas.html'; }, 800);
        return;
      }
      const reportId = new URLSearchParams(location.search).get('id');
      if (!reportId) {
        toast('Selecciona un reporte desde la búsqueda antes de reclamar.', 'error');
        return;
      }
      const data = new FormData(form);
      const evidence = form.querySelector('#evidencia')?.files[0];
      if (evidence && evidence.size > 10 * 1024 * 1024 - 1024) {
        toast('El archivo de evidencia debe ser menor a 10 MB.', 'error');
        return;
      }
      if (evidence && !/\.(jpe?g|png|pdf)$/i.test(evidence.name)) {
        toast('Solo se permiten archivos JPG, PNG o PDF.', 'error');
        return;
      }
      try {
        const claim = await api('/api/claims', {
          method: 'POST',
          body: JSON.stringify({
            report_id: reportId,
            motivo: data.get('motivo'),
            descripcion: data.get('descripcion-reclamo'),
            identificador: data.get('documento')
          })
        });
        if (evidence) {
          const evidenceData = new FormData();
          evidenceData.append('file', evidence);
          await api(`/api/claims/${encodeURIComponent(claim.id)}/evidence`, {
            method: 'POST',
            body: evidenceData
          });
        }
        toast(`Reclamación ${claim.id} enviada correctamente.`);
        setTimeout(() => { location.href = `05-seguimiento.html?id=${encodeURIComponent(reportId)}`; }, 700);
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }

    if (form.matches('#tracking-search')) {
      event.preventDefault();
      const reportId = form.querySelector('input').value.trim();
      if (reportId) location.href = `05-seguimiento.html?id=${encodeURIComponent(reportId)}`;
      return;
    }

    if (form.matches('#claim-search')) {
      event.preventDefault();
      renderClaims(form.querySelector('input').value.trim());
      return;
    }

    if (form.matches('#custody-form')) {
      event.preventDefault();
      await updateCustody(form);
      return;
    }

    if (form.matches('#delivery-form')) {
      event.preventDefault();
      await deliverClaim(form);
      return;
    }

    if (form.matches('#category-form')) {
      event.preventDefault();
      await createCategory(form);
      return;
    }
  }, true);

  if (document.querySelector('.search-layout')) {
    loadCategories(['#categoria']);
    searchReports();
    document.querySelector('.filter-stack .btn-primary')?.addEventListener('click', searchReports);
    document.querySelector('.search-inline .btn')?.addEventListener('click', searchReports);
    document.querySelector('.search-inline input')?.addEventListener('keydown', event => {
      if (event.key === 'Enter') searchReports();
    });
  }

  async function renderTracking(reportId) {
    const results = document.querySelector('#tracking-result');
    if (!results || !reportId) return;
    try {
      const tracking = await api(`/api/reports/${encodeURIComponent(reportId)}/tracking`);
      results.replaceChildren();
      const heading = document.createElement('h2');
      heading.className = 'section-title';
      heading.textContent = `${tracking.report.id} · ${tracking.report.titulo}`;
      const status = document.createElement('p');
      status.className = 'status info';
      status.textContent = `Estado: ${tracking.report.estado}`;
      const claimsTitle = document.createElement('h3');
      claimsTitle.className = 'mini-title';
      claimsTitle.textContent = 'Reclamaciones';
      const claims = document.createElement('ul');
      claims.className = 'timeline';
      tracking.claims.forEach(claim => {
        const item = document.createElement('li');
        item.textContent = `${claim.id}: ${claim.estado} · ${claim.created_at}`;
        claims.appendChild(item);
      });
      if (!tracking.claims.length) {
        const item = document.createElement('li');
        item.textContent = 'Todavía no hay reclamaciones.';
        claims.appendChild(item);
      }
      const activityTitle = document.createElement('h3');
      activityTitle.className = 'mini-title';
      activityTitle.textContent = 'Custodia y entregas';
      const activity = document.createElement('ul');
      activity.className = 'timeline';
      tracking.custody.forEach(row => {
        const item = document.createElement('li');
        item.textContent = `Custodia en ${row.ubicacion} · ${row.fecha_recepcion}`;
        activity.appendChild(item);
      });
      tracking.deliveries.forEach(row => {
        const item = document.createElement('li');
        item.textContent = `Entrega ${row.id} a ${row.receptor_nombre} · ${row.created_at}`;
        activity.appendChild(item);
      });
      if (!activity.childElementCount) {
        const item = document.createElement('li');
        item.textContent = 'Sin registros de custodia o entrega.';
        activity.appendChild(item);
      }
      results.append(heading, status, claimsTitle, claims, activityTitle, activity);
    } catch (error) {
      toast(`No se pudo cargar el seguimiento: ${error.message}`, 'error');
    }
  }

  async function renderClaimReport() {
    const reportId = new URLSearchParams(location.search).get('id');
    if (!document.querySelector('.claim-grid')) return;
    if (!reportId) return;
    try {
      const report = await api(`/api/reports/${encodeURIComponent(reportId)}`);
      setText('#report-initial', report.titulo.charAt(0).toUpperCase());
      setText('#report-id', report.id);
      setText('#report-status', report.estado);
      setText('#report-title', report.titulo);
      setText('#report-description', `${report.categoria} · ${report.zona} · ${report.fecha}. ${report.descripcion}`);
    } catch (error) {
      setText('#report-title', 'No se encontró el reporte');
      setText('#report-description', error.message);
      toast(`No se pudo cargar el reporte: ${error.message}`, 'error');
    }
  }

  renderClaimReport();

  if (document.querySelector('.dashboard-grid')) {
    const trackingForm = document.querySelector('#tracking-search');
    if (trackingForm) {
      const reportId = new URLSearchParams(location.search).get('id');
      const input = trackingForm.querySelector('input');
      if (reportId) input.value = reportId;
      renderTracking(reportId);
    }
  }

  let claimsCache = [];
  let selectedClaim = null;
  const claimList = document.querySelector('#claims-list');

  async function renderClaims(query = '') {
    if (!claimList) return;
    try {
      claimsCache = await api('/api/claims');
      const filtered = claimsCache.filter(claim => {
        const text = `${claim.id} ${claim.report_id} ${claim.report_titulo} ${claim.reclamante}`.toLowerCase();
        return !query || text.includes(query.toLowerCase());
      });
      claimList.replaceChildren();
      if (!filtered.length) {
        claimList.textContent = 'No hay reclamaciones que coincidan.';
        return;
      }
      filtered.forEach(claim => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'report-item claim-select';
        button.dataset.claimId = claim.id;
        button.textContent = `${claim.id} · ${claim.report_id} · ${claim.report_titulo} · ${claim.estado}`;
        claimList.appendChild(button);
      });
      selectClaim(filtered[0]);
    } catch (error) {
      toast(`No se pudieron cargar las reclamaciones: ${error.message}`, 'error');
    }
  }

  function selectClaim(claim) {
    if (!claim) return;
    selectedClaim = claim;
    setText('#claim-report-id', claim.report_id);
    setText('#claim-report-title', claim.report_titulo);
    setText('#claim-report-category', claim.categoria);
    setText('#claim-report-zone', claim.zona);
    setText('#claim-state', claim.estado);
    setText('#claimant-name', claim.reclamante);
    setText('#claimant-id', claim.reclamante_identificacion);
    const input = document.querySelector('#custody-custodian');
    if (input && !input.value) input.value = session()?.user?.identificacion || '';
  }

  document.addEventListener('click', async event => {
    const claimButton = event.target.closest('[data-claim-id]');
    if (claimButton) {
      selectClaim(claimsCache.find(claim => claim.id === claimButton.dataset.claimId));
      return;
    }
    const reviewButton = event.target.closest('[data-review-state]');
    if (reviewButton) {
      if (!selectedClaim) { toast('Selecciona una reclamación primero.', 'error'); return; }
      try {
        await api(`/api/claims/${encodeURIComponent(selectedClaim.id)}/review`, {
          method: 'POST',
          body: JSON.stringify({ estado: reviewButton.dataset.reviewState })
        });
        toast('Estado de reclamación actualizado.');
        await renderClaims(document.querySelector('#reclamo')?.value.trim() || '');
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  if (claimList) renderClaims();

  async function updateCustody(form) {
    if (!selectedClaim) { toast('Selecciona una reclamación primero.', 'error'); return; }
    try {
      await api(`/api/reports/${encodeURIComponent(selectedClaim.report_id)}/custody`, {
        method: 'POST',
        body: JSON.stringify({
          ubicacion: form.querySelector('[name="ubicacion"]').value.trim(),
          custodio: form.querySelector('[name="custodio"]').value.trim(),
          observaciones: form.querySelector('[name="observaciones"]').value.trim()
        })
      });
      toast('Custodia registrada correctamente.');
      form.reset();
      selectClaim(selectedClaim);
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  async function deliverClaim(form) {
    if (!selectedClaim) { toast('Selecciona una reclamación primero.', 'error'); return; }
    try {
      await api('/api/deliveries', {
        method: 'POST',
        body: JSON.stringify({
          report_id: selectedClaim.report_id,
          claim_id: selectedClaim.id,
          receptor_nombre: form.querySelector('[name="receptor_nombre"]').value.trim(),
          receptor_identificacion: form.querySelector('[name="receptor_identificacion"]').value.trim(),
          observaciones: form.querySelector('[name="observaciones"]').value.trim()
        })
      });
      toast('Entrega registrada y caso cerrado.');
      await renderClaims(document.querySelector('#reclamo')?.value.trim() || '');
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  async function createCategory(form) {
    try {
      await api('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ nombre: form.querySelector('[name="nombre"]').value.trim() })
      });
      toast('Categoría creada.');
      form.reset();
      await renderAdmin();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  async function renderAdmin() {
    if (!document.querySelector('.audit-table')) return;
    try {
      const [summary, users, categories, audit] = await Promise.all([
        api('/api/admin/summary'),
        api('/api/admin/users'),
        api('/api/categories'),
        api('/api/audit')
      ]);
      const values = [
        summary.usuarios_activos,
        summary.casos_abiertos,
        summary.entregas,
        summary.reclamaciones_pendientes
      ];
      document.querySelectorAll('.admin-summary-grid .summary-card strong').forEach((item, index) => {
        item.textContent = String(values[index] ?? 0);
      });
      const roleTable = document.querySelector('#users-table tbody');
      if (roleTable) {
        roleTable.replaceChildren();
        users.forEach(user => {
          const row = document.createElement('tr');
          [user.nombre, user.correo].forEach(value => {
            const cell = document.createElement('td');
            cell.textContent = value;
            row.appendChild(cell);
          });
          const roleCell = document.createElement('td');
          const select = document.createElement('select');
          select.setAttribute('aria-label', `Rol de ${user.nombre}`);
          ['comunidad', 'seguridad', 'administrador'].forEach(role => addOption(select, role, role));
          select.value = user.rol;
          select.addEventListener('change', async () => {
            try {
              await api(`/api/users/${user.id}/role`, {
                method: 'POST',
                body: JSON.stringify({ rol: select.value })
              });
              toast(`Rol de ${user.nombre} actualizado.`);
            } catch (error) {
              select.value = user.rol;
              toast(error.message, 'error');
            }
          });
          roleCell.appendChild(select);
          row.appendChild(roleCell);
          roleTable.appendChild(row);
        });
      }
      const categoriesTable = document.querySelector('#categories-table tbody');
      if (categoriesTable) {
        categoriesTable.replaceChildren();
        categories.forEach(category => {
          const row = document.createElement('tr');
          [category.nombre, 'Activa'].forEach(value => {
            const cell = document.createElement('td');
            cell.textContent = value;
            row.appendChild(cell);
          });
          categoriesTable.appendChild(row);
        });
      }
      const auditTable = document.querySelector('.audit-table tbody');
      if (auditTable) {
        auditTable.replaceChildren();
        audit.forEach(entry => {
          const row = document.createElement('tr');
          [entry.created_at, entry.usuario || 'Sistema', entry.evento, entry.resultado].forEach(value => {
            const cell = document.createElement('td');
            cell.textContent = value;
            row.appendChild(cell);
          });
          auditTable.appendChild(row);
        });
      }
    } catch (error) {
      toast(`No se pudo cargar la administración: ${error.message}`, 'error');
    }
  }

  renderAdmin();
  window.espeApi = { api, session, clearSession, toast };
})();
