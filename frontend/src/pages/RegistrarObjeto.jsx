import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { reportes } from '../api/services.js';
import { useToast } from '../context/ToastContext.jsx';
import useCategorias from '../hooks/useCategorias.js';
import { ZONAS, hoy } from '../constants.js';
import { Field, PageHeader } from '../components/ui.jsx';
import ReportCard from '../components/ReportCard.jsx';

const inicial = tipo => ({
  tipo: tipo === 'encontrado' ? 'encontrado' : 'perdido',
  categoria: '', titulo: '', fecha: '', zona: '', descripcion: '', detalles_privados: ''
});

// Patrones de datos de contacto que no deben aparecer en la descripción pública (RNF-02).
const CONTACTO = /(\b\d{7,10}\b)|([^\s@]+@[^\s@]+\.[a-z]{2,})/i;

// staff: Seguridad registra hallazgos recibidos en garita desde su panel.
export default function RegistrarObjeto({ staff = false }) {
  const [params] = useSearchParams();
  const toast = useToast();
  const { categorias } = useCategorias();
  const [form, setForm] = useState(() => inicial(staff ? 'encontrado' : params.get('tipo')));
  const verObjeto = r => (staff ? `/panel/seguimiento/${encodeURIComponent(r.id)}` : `/objetos/${encodeURIComponent(r.id)}`);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  const cambiar = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  const contactoEnDescripcion = useMemo(() => CONTACTO.test(form.descripcion) || CONTACTO.test(form.titulo), [form.descripcion, form.titulo]);

  function validar() {
    const e = {};
    if (!form.categoria) e.categoria = 'Selecciona una categoría.';
    if (form.titulo.trim().length < 4) e.titulo = 'Escribe un título descriptivo (mínimo 4 caracteres).';
    if (!form.fecha) e.fecha = 'Indica la fecha aproximada.';
    else if (form.fecha > hoy()) e.fecha = 'La fecha no puede ser futura.';
    if (!form.zona) e.zona = 'Selecciona la zona del campus.';
    if (form.descripcion.trim().length < 10) e.descripcion = 'Describe el objeto (mínimo 10 caracteres).';
    if (contactoEnDescripcion) e.descripcion = 'No incluyas teléfonos, correos ni números de identificación en la información pública.';
    setErrores(e);
    return !Object.keys(e).length;
  }

  async function guardar(event) {
    event.preventDefault();
    if (!validar()) return;
    setEnviando(true);
    try {
      const datos = { ...form, titulo: form.titulo.trim(), descripcion: form.descripcion.trim(), detalles_privados: form.detalles_privados.trim() };
      const { id } = await reportes.registrar(datos);
      // RF-06: posibles coincidencias = reportes del tipo opuesto en la misma categoría.
      const opuesto = datos.tipo === 'perdido' ? 'encontrado' : 'perdido';
      const coincidencias = (await reportes.buscar({ tipo: opuesto, categoria: datos.categoria }).catch(() => []))
        .filter(r => r.estado !== 'devuelto').slice(0, 5);
      setResultado({ id, tipo: datos.tipo, coincidencias });
      toast.success(`Reporte ${id} registrado correctamente.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setEnviando(false);
    }
  }

  if (resultado) {
    return (
      <>
        <PageHeader icon="✓" title="Reporte registrado" />
        <section className="panel">
          <p className="lead">Tu reporte quedó registrado con el código:</p>
          <p className="code-display">{resultado.id}</p>
          <p>Guarda este código para consultar el estado del caso en <Link to={`${staff ? '/panel' : ''}/seguimiento/${resultado.id}`}>Seguimiento</Link>.</p>
          {staff ? (
            <div className="callout callout-info">
              <strong>Siguiente paso:</strong> registra la recepción física del objeto, su ubicación y custodio.
            </div>
          ) : resultado.tipo === 'encontrado' ? (
            <div className="callout callout-info">
              <strong>Siguiente paso:</strong> entrega el objeto en la garita de Seguridad más cercana. El personal registrará su recepción, ubicación y custodio.
              No entregues el objeto directamente a quien diga ser su dueño.
            </div>
          ) : (
            <div className="callout callout-info">
              Tu reporte permanecerá <strong>activo</strong> aunque no tenga coincidencias. Revisa periódicamente la búsqueda: cuando aparezca un hallazgo similar podrás reclamarlo.
            </div>
          )}
          <div className="form-actions">
            <button className="btn btn-secondary" type="button" onClick={() => { setResultado(null); setForm(inicial(resultado.tipo)); }}>Registrar otro</button>
            {staff
              ? <Link className="btn btn-primary" to={`/panel/seguridad/custodia?objeto=${resultado.id}`}>Registrar recepción y custodia</Link>
              : <Link className="btn btn-primary" to={`/objetos/${resultado.id}`}>Ver mi reporte</Link>}
          </div>
        </section>

        <section className="section">
          <h2 className="section-heading">Posibles coincidencias</h2>
          <p className="muted">Reportes {resultado.tipo === 'perdido' ? 'de objetos encontrados' : 'de objetos perdidos'} en la misma categoría. Una coincidencia es solo una pista: la entrega requiere reclamación y verificación de Seguridad.</p>
          {resultado.coincidencias.length ? (
            <div className="report-list">{resultado.coincidencias.map(r => <ReportCard key={r.id} report={r} compact detailHref={verObjeto} />)}</div>
          ) : <div className="empty-state"><strong>Sin coincidencias por ahora.</strong><p>Tu reporte seguirá activo para futuras revisiones.</p></div>}
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader icon={staff ? undefined : '✎'} title={staff ? 'Registrar hallazgo' : 'Registrar nuevo reporte'}
        subtitle={staff
          ? 'Registra un objeto entregado en garita. Después podrás registrar su recepción y custodia.'
          : 'Los campos marcados con * son obligatorios. La sección privada solo la verá el personal de Seguridad.'} />

      <form className="panel" onSubmit={guardar} noValidate>
        {!staff && <fieldset className="field">
          <legend className="field-label">Tipo de reporte <span className="required">*</span></legend>
          <div className="segmented">
            <label className={form.tipo === 'perdido' ? 'active' : ''}>
              <input type="radio" name="tipo" value="perdido" checked={form.tipo === 'perdido'} onChange={cambiar} />
              Objeto perdido
            </label>
            <label className={form.tipo === 'encontrado' ? 'active' : ''}>
              <input type="radio" name="tipo" value="encontrado" checked={form.tipo === 'encontrado'} onChange={cambiar} />
              Objeto encontrado
            </label>
          </div>
        </fieldset>}

        <div className="field-row">
          <Field label="Categoría del objeto" htmlFor="categoria" required>
            <select id="categoria" name="categoria" value={form.categoria} onChange={cambiar} aria-invalid={!!errores.categoria}>
              <option value="">Seleccionar categoría</option>
              {categorias.map(c => <option key={c.id} value={c.nombre}>{c.nombre}</option>)}
            </select>
            {errores.categoria && <small className="error-text">{errores.categoria}</small>}
          </Field>
          <Field label="Zona del campus" htmlFor="zona" required>
            <select id="zona" name="zona" value={form.zona} onChange={cambiar} aria-invalid={!!errores.zona}>
              <option value="">Seleccionar zona</option>
              {ZONAS.map(z => <option key={z}>{z}</option>)}
            </select>
            {errores.zona && <small className="error-text">{errores.zona}</small>}
          </Field>
        </div>

        <div className="field-row">
          <Field label="Título del reporte" htmlFor="titulo" required>
            <input id="titulo" name="titulo" value={form.titulo} onChange={cambiar} maxLength={120}
              placeholder="Ej.: Mochila para laptop de color negro" aria-invalid={!!errores.titulo} />
            {errores.titulo && <small className="error-text">{errores.titulo}</small>}
          </Field>
          <Field label={form.tipo === 'perdido' ? 'Fecha aproximada de pérdida' : 'Fecha del hallazgo'} htmlFor="fecha" required>
            <input id="fecha" name="fecha" type="date" max={hoy()} value={form.fecha} onChange={cambiar} aria-invalid={!!errores.fecha} />
            {errores.fecha && <small className="error-text">{errores.fecha}</small>}
          </Field>
        </div>

        <Field label="Descripción pública" htmlFor="descripcion" required
          hint="Visible para otros usuarios. Describe color, marca o tamaño, sin datos de contacto ni detalles que permitan a otra persona apropiarse del objeto.">
          <textarea id="descripcion" name="descripcion" rows={4} maxLength={600} value={form.descripcion} onChange={cambiar}
            placeholder="Detalle general del objeto…" aria-invalid={!!errores.descripcion} />
          {errores.descripcion && <small className="error-text">{errores.descripcion}</small>}
        </Field>

        <div className="private-box">
          <h2 className="section-title">🔒 Sección privada — prueba de propiedad no visible públicamente</h2>
          <Field label="Detalles clave" htmlFor="detalles_privados"
            hint={form.tipo === 'perdido'
              ? 'Ej.: stickers, contenido interno, protector de pantalla, número de serie. Seguridad los usará para verificar la titularidad.'
              : 'Ej.: contenido encontrado dentro del objeto o marcas particulares. No se publican.'}>
            <textarea id="detalles_privados" name="detalles_privados" rows={3} maxLength={600}
              value={form.detalles_privados} onChange={cambiar} />
          </Field>
        </div>

        <div className="form-actions">
          <Link className="btn btn-secondary" to={staff ? '/panel/seguridad/custodia' : '/'}>Cancelar</Link>
          <button className="btn btn-primary" type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar reporte'}</button>
        </div>
      </form>
    </>
  );
}
