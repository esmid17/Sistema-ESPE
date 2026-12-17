import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { reportes } from '../../api/services.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { ESTADOS, ZONAS, formatearFecha } from '../../constants.js';
import { EmptyState, PageHeader, Spinner, StatusBadge, TipoBadge } from '../../components/ui.jsx';

const ORDEN_ESTADOS = ['nuevo', 'bajo_custodia', 'en_revision', 'aprobada', 'devuelto'];

// Tablero del personal con todos los reportes registrados (RF-04, RF-08, RF-018).
// Cada fila abre la vista del caso, desde donde se sigue y se gestiona su estado.
export default function Reportes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [lista, setLista] = useState(null);
  const [categorias, setCategorias] = useState([]);
  const [error, setError] = useState(null);

  const filtro = {
    q: params.get('q') || '',
    tipo: params.get('tipo') || '',
    estado: params.get('estado') || '',
    categoria: params.get('categoria') || '',
    zona: params.get('zona') || ''
  };
  const cambiar = (campo, valor) => {
    const siguiente = new URLSearchParams(params);
    if (valor) siguiente.set(campo, valor); else siguiente.delete(campo);
    setParams(siguiente, { replace: true });
  };

  useEffect(() => {
    reportes.buscar({}).then(setLista).catch(e => { setError(e.message); setLista([]); });
    reportes.categorias().then(c => setCategorias(c.map(x => x.nombre || x))).catch(() => {});
  }, []);

  const conteo = useMemo(() => {
    const base = Object.fromEntries(ORDEN_ESTADOS.map(e => [e, 0]));
    (lista || []).forEach(r => { base[r.estado] = (base[r.estado] || 0) + 1; });
    return base;
  }, [lista]);

  const visibles = (lista || []).filter(r =>
    (!filtro.tipo || r.tipo === filtro.tipo) &&
    (!filtro.estado || r.estado === filtro.estado) &&
    (!filtro.categoria || r.categoria === filtro.categoria) &&
    (!filtro.zona || r.zona === filtro.zona) &&
    `${r.id} ${r.titulo} ${r.descripcion} ${r.zona}`.toLowerCase().includes(filtro.q.toLowerCase()));

  return (
    <>
      <PageHeader title="Reportes y casos"
        subtitle={user.rol === 'seguridad'
          ? 'Todos los objetos registrados. Abre un caso para ver su historial y gestionar su estado.'
          : 'Todos los objetos registrados y el estado de cada caso. Vista de consulta (política 3.7).'} />

      <section className="kpi-grid kpi-grid-6">
        <button type="button" className={`kpi kpi-filter ${!filtro.estado ? 'active' : ''}`} onClick={() => cambiar('estado', '')}>
          <span>Total de reportes</span><strong>{lista ? lista.length : '—'}</strong>
        </button>
        {ORDEN_ESTADOS.map(e => (
          <button key={e} type="button" className={`kpi kpi-filter accent-${ESTADOS[e].tone} ${filtro.estado === e ? 'active' : ''}`}
            onClick={() => cambiar('estado', filtro.estado === e ? '' : e)}>
            <span>{ESTADOS[e].label}</span><strong>{lista ? conteo[e] : '—'}</strong>
          </button>
        ))}
      </section>

      <section className="panel">
        <div className="toolbar toolbar-wrap">
          <input type="search" aria-label="Buscar reporte" placeholder="Código OBJ-, título, descripción…" value={filtro.q}
            onChange={e => cambiar('q', e.target.value)} />
          <select aria-label="Tipo" value={filtro.tipo} onChange={e => cambiar('tipo', e.target.value)}>
            <option value="">Perdidos y encontrados</option>
            <option value="encontrado">Encontrados</option>
            <option value="perdido">Perdidos</option>
          </select>
          <select aria-label="Estado" value={filtro.estado} onChange={e => cambiar('estado', e.target.value)}>
            <option value="">Todos los estados</option>
            {ORDEN_ESTADOS.map(e => <option key={e} value={e}>{ESTADOS[e].label}</option>)}
          </select>
          <select aria-label="Categoría" value={filtro.categoria} onChange={e => cambiar('categoria', e.target.value)}>
            <option value="">Todas las categorías</option>
            {categorias.map(c => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Zona" value={filtro.zona} onChange={e => cambiar('zona', e.target.value)}>
            <option value="">Todas las zonas</option>
            {ZONAS.map(z => <option key={z}>{z}</option>)}
          </select>
        </div>

        {error && <div className="callout callout-error">{error}</div>}
        {lista === null ? <Spinner /> : visibles.length ? (
          <div className="table-wrap">
            <table className="data-table table-clickable">
              <thead>
                <tr><th>Código</th><th>Objeto</th><th>Tipo</th><th>Categoría</th><th>Zona</th><th>Fecha</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {visibles.map(r => (
                  <tr key={r.id} tabIndex={0} onClick={() => navigate(`/panel/casos/${r.id}`)}
                    onKeyDown={e => { if (e.key === 'Enter') navigate(`/panel/casos/${r.id}`); }}>
                    <td className="mono">{r.id}</td>
                    <td><strong>{r.titulo}</strong></td>
                    <td><TipoBadge tipo={r.tipo} /></td>
                    <td>{r.categoria}</td>
                    <td>{r.zona}</td>
                    <td>{formatearFecha(r.fecha)}</td>
                    <td><StatusBadge estado={r.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="No hay reportes con estos filtros." />}
        {lista && <p className="muted small">{visibles.length} de {lista.length} reportes</p>}
      </section>
    </>
  );
}
