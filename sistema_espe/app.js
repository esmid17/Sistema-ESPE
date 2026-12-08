(() => {
  const STORAGE = {
    reports: 'espe_reports',
    claims: 'espe_claims',
    audit: 'espe_audit',
    session: 'espe_session'
  };

  const read = (key, fallback = []) => {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch (_) { return fallback; }
  };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const uid = (prefix) => {
    const value = Date.now().toString().slice(-5);
    return `${prefix}-${value}`;
  };
  const escapeHtml = (value) => String(value || '').replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":"&#39;", '"':'&quot;' }[char]));

  function audit(user, event, result) {
    const rows = read(STORAGE.audit, []);
    rows.unshift({ fecha: new Date().toISOString().slice(0, 16).replace('T', ' '), usuario: user, evento: event, resultado: result });
    write(STORAGE.audit, rows.slice(0, 100));
  }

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
    setTimeout(() => item.remove(), 3800);
  }

  const reportForm = document.querySelector('#registro-reporte, form[action="#"]');
  if (document.body.contains(document.querySelector('form[action="#"]'))) {
    document.querySelectorAll('form[action="#"]').forEach(form => {
      form.addEventListener('submit', event => {
        if (form.querySelector('#titulo') && form.querySelector('#categoria')) {
          event.preventDefault();
          if (!form.checkValidity()) { form.reportValidity(); return; }
          const data = new FormData(form);
          const report = {
            id: uid('OBJ'), tipo: data.get('tipo') || 'perdido', categoria: data.get('categoria'),
            titulo: data.get('titulo'), fecha: data.get('fecha'), zona: data.get('zona'),
            descripcion: data.get('descripcion'), detalles: data.get('detalles'), estado: 'Nuevo'
          };
          const reports = read(STORAGE.reports);
          reports.unshift(report);
          write(STORAGE.reports, reports);
          audit('usuario.registrado', `Registro de objeto ${report.id}`, 'Exitoso');
          toast(`Reporte ${report.id} guardado correctamente.`);
          setTimeout(() => { window.location.href = 'busqueda.html'; }, 700);
        }
      });
    });
  }

  const searchPage = document.querySelector('.search-layout');
  if (searchPage) {
    const cards = [...document.querySelectorAll('.result-card')];
    const type = document.querySelector('#tipo');
    const category = document.querySelector('#categoria');
    const zone = document.querySelector('#zona');
    const keyword = document.querySelector('#palabra');
    const inline = document.querySelector('.search-inline input');
    const apply = document.querySelector('.filter-stack .btn-primary');

    function renderSavedReports() {
      const reports = read(STORAGE.reports);
      if (!reports.length) return;
      const column = document.querySelector('.results-column');
      reports.forEach(report => {
        const article = document.createElement('article');
        article.className = 'panel result-card saved-result';
        article.dataset.type = report.tipo;
        article.dataset.category = report.categoria;
        article.dataset.zone = report.zona;
        article.innerHTML = `
          <div class="result-visual">${escapeHtml(report.titulo).charAt(0).toUpperCase()}</div>
          <div class="result-body">
            <div class="result-meta"><span class="tag ${report.tipo === 'encontrado' ? 'tag-green' : 'tag-blue'}">${report.tipo === 'encontrado' ? 'Encontrado' : 'Perdido'}</span><span class="meta-id">${escapeHtml(report.id)}</span></div>
            <h3>${escapeHtml(report.titulo)}</h3><p>${escapeHtml(report.descripcion)}</p>
            <div class="tags-row"><span>${escapeHtml(report.categoria)}</span><span>${escapeHtml(report.zona)}</span><span>${escapeHtml(report.fecha)}</span></div>
          </div>
          <a class="btn btn-secondary" href="reclamaciones.html?id=${encodeURIComponent(report.id)}">Ver detalle</a>`;
        column.insertBefore(article, column.children[2]);
      });
    }

    function filterResults() {
      const q = (inline?.value || keyword?.value || '').toLowerCase().trim();
      let visible = 0;
      document.querySelectorAll('.result-card').forEach(card => {
        const text = card.textContent.toLowerCase();
        const typeOk = !type || type.value === 'Todos' || (card.dataset.type ? card.dataset.type === (type.value === 'Objeto perdido' ? 'perdido' : 'encontrado') : text.includes(type.value.toLowerCase()));
        const categoryOk = !category || category.value === 'Todas' || !card.dataset.category || card.dataset.category === category.value;
        const zoneOk = !zone || zone.value === 'Todos' || !card.dataset.zone || card.dataset.zone === zone.value;
        const qOk = !q || text.includes(q);
        card.hidden = !(typeOk && categoryOk && zoneOk && qOk);
        if (!card.hidden) visible++;
      });
      const summary = document.querySelector('.result-summary .status');
      if (summary) summary.textContent = `${visible} coincidencias`;
    }

    renderSavedReports();
    apply?.addEventListener('click', filterResults);
    document.querySelector('.search-inline .btn')?.addEventListener('click', filterResults);
    keyword?.addEventListener('input', () => { if (keyword.value.length === 0) filterResults(); });
    inline?.addEventListener('keydown', event => { if (event.key === 'Enter') filterResults(); });
  }

  const claimForm = document.querySelector('.claim-grid form[action="#"]');
  if (claimForm) {
    claimForm.addEventListener('submit', event => {
      event.preventDefault();
      if (!claimForm.checkValidity()) { claimForm.reportValidity(); return; }
      const data = new FormData(claimForm);
      const claim = { id: uid('REC'), motivo: data.get('motivo'), descripcion: data.get('descripcion-reclamo'), documento: data.get('documento'), estado: 'En evaluación', fecha: new Date().toISOString().slice(0, 10) };
      const claims = read(STORAGE.claims);
      claims.unshift(claim);
      write(STORAGE.claims, claims);
      audit('usuario.registrado', `Presentación de reclamación ${claim.id}`, 'En evaluación');
      toast(`Reclamación ${claim.id} enviada correctamente.`);
      setTimeout(() => { window.location.href = 'seguimiento.html'; }, 700);
    });
  }

  const accountForm = document.querySelector('.auth-grid form[action="#"]');
  if (accountForm) {
    accountForm.addEventListener('submit', event => {
      event.preventEvent?.();
      event.preventDefault();
      const pass = document.querySelector('#password');
      const confirm = document.querySelector('#confirmar');
      if (pass.value.length < 8) { toast('La contraseña debe tener al menos 8 caracteres.', 'error'); pass.focus(); return; }
      if (pass.value !== confirm.value) { toast('Las contraseñas no coinciden.', 'error'); confirm.focus(); return; }
      if (!accountForm.checkValidity()) { accountForm.reportValidity(); return; }
      audit(document.querySelector('#correo').value, 'Registro y verificación de cuenta', 'Exitoso');
      toast('Cuenta creada. Continúa con la verificación de correo.');
    });
  }

  const auditTable = document.querySelector('.audit-table tbody');
  if (auditTable) {
    const saved = read(STORAGE.audit, []);
    if (saved.length) {
      auditTable.innerHTML = saved.slice(0, 10).map(row => `<tr><td>${escapeHtml(row.fecha)}</td><td>${escapeHtml(row.usuario)}</td><td>${escapeHtml(row.evento)}</td><td>${escapeHtml(row.resultado)}</td></tr>`).join('');
    }
  }

  document.querySelectorAll('a[href="#"]').forEach(link => link.addEventListener('click', event => event.preventDefault()));
})();
