import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { reportes } from '../api/services.js';
import useCategorias from '../hooks/useCategorias.js';
import { ESTADOS, ZONAS } from '../constants.js';
import { EmptyState, PageHeader, Spinner } from '../components/ui.jsx';
import ReportCard from '../components/ReportCard.jsx';

const CAMPOS = ['q', 'tipo', 'categoria', 'zona', 'fecha'];

export default function Buscar() {
  const [params, setParams] = useSearchParams();
  const { categorias } = useCategorias();
  const [filtros, setFiltros] = useState(() => Object.fromEntries(CAMPOS.map(c => [c, params.get(c) || ''])));
  const [mostrarDevueltos, setMostrarDevueltos] = useState(false);
  const [resultados, setResultados] = useState(null);
  const [error, setError] = useState(null);

  // La URL es la fuente de verdad: permite compartir y volver a una búsqueda.
  useEffect(() => {
    const consulta = Object.fromEntries(CAMPOS.map(c => [c, params.get(c) || '']));
    setFiltros(consulta);
    setResultados(null);
    setError(null);
    reportes.buscar(consulta).then(setResultados).catch(e => { setError(e.message); setResultados([]); });
  }, [params]);

  const cambiar = e => setFiltros(f => ({ ...f, [e.target.name]: e.target.value }));
  const aplicar = e => {
    e?.preventDefault();
    setParams(Object.fromEntries(Object.entries(filtros).filter(([, v]) => v.trim())));
  };
  const limpiar = () => setParams({});

  const visibles = (resultados || []).filter(r => mostrarDevueltos || r.estado !== 'devuelto');

  return (
    <>
      <PageHeader icon="⌕" title="Búsqueda y consulta de objetos"
        subtitle="Filtra por tipo, categoría, fecha y zona. Solo se muestra información pública." />

      <div className="search-layout">
        <form className="panel filters" onSubmit={aplicar} aria-label="Filtros de búsqueda">
          <h2 className="section-title">Filtros</h2>
          <label className="field-label" htmlFor="f-q">Palabras clave o código</label>
          <input id="f-q" name="q" type="search" value={filtros.q} onChange={cambiar} placeholder="Ej.: mochila, OBJ-…" />

          <label className="field-label" htmlFor="f-tipo">Tipo de reporte</label>
          <select id="f-tipo" name="tipo" value={filtros.tipo} onChange={cambiar}>
            <option value="">Todos</option>
            <option value="perdido">Objeto perdido</option>
            <option value="encontrado">Objeto encontrado</option>
          </select>

          <label className="field-label" htmlFor="f-categoria">Categoría</label>
          <select id="f-categoria" name="categoria" value={filtros.categoria} onChange={cambiar}>
            <option value="">Todas</option>
            {categorias.map(c => <option key={c.id} value={c.nombre}>{c.nombre}</option>)}
          </select>

          <label className="field-label" htmlFor="f-fecha">Fecha</label>
          <input id="f-fecha" name="fecha" type="date" value={filtros.fecha} onChange={cambiar} />

          <label className="field-label" htmlFor="f-zona">Zona del campus</label>
          <select id="f-zona" name="zona" value={filtros.zona} onChange={cambiar}>
            <option value="">Todas</option>
            {ZONAS.map(z => <option key={z}>{z}</option>)}
          </select>

          <label className="check">
            <input type="checkbox" checked={mostrarDevueltos} onChange={e => setMostrarDevueltos(e.target.checked)} />
            Incluir objetos ya devueltos
          </label>

          <button className="btn btn-primary btn-block" type="submit">Aplicar filtros</button>
          <button className="btn btn-ghost btn-block" type="button" onClick={limpiar}>Limpiar</button>
        </form>

        <section className="results" aria-live="polite">
          <div className="results-bar panel">
            <strong>Resultados</strong>
            {resultados && <span className="badge badge-teal">{visibles.length} {visibles.length === 1 ? 'reporte' : 'reportes'}</span>}
            <div className="legend">
              {['nuevo', 'en_revision', 'bajo_custodia', 'devuelto'].map(e => (
                <span key={e} className={`dot dot-${ESTADOS[e].tone}`}>{ESTADOS[e].label}</span>
              ))}
            </div>
          </div>
          {error && <div className="callout callout-error">{error}</div>}
          {resultados === null ? <Spinner /> : visibles.length ? (
            <div className="report-list">{visibles.map(r => <ReportCard key={r.id} report={r} />)}</div>
          ) : (
            <EmptyState title="No se encontraron reportes con esos filtros.">
              Prueba con otras palabras o amplía la búsqueda. Si perdiste algo, registra un reporte: permanecerá activo.
            </EmptyState>
          )}
        </section>
      </div>
    </>
  );
}
