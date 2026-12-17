import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { cuentas, reportes } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ESTADOS, ROLES, formatearFecha } from '../constants.js';
import { EmptyState, PageHeader, Spinner, StatusBadge } from '../components/ui.jsx';

const SECCIONES = {
  indicadores: { titulo: 'Reportes de gestión', subtitulo: 'Indicadores de seguimiento sobre objetos, reclamaciones y devoluciones (RF-018).' },
  usuarios: { titulo: 'Usuarios y roles', subtitulo: 'Asigna o retira el rol de Seguridad. Las cuentas nuevas son de la comunidad y el rol de administrador no se asigna desde el sistema.' },
  categorias: { titulo: 'Categorías', subtitulo: 'Clasificación de los objetos para búsquedas y coincidencias.' },
  auditoria: { titulo: 'Auditoría', subtitulo: 'Eventos relevantes con fecha, usuario y resultado (RF-016). Solo lectura.' }
};

const porcentaje = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10} %` : '—');

// Panel del administrador del sistema (RF-016 a RF-018). La administración no aprueba reclamaciones.
export default function Administracion() {
  const { seccion } = useParams();
  const toast = useToast();
  const [datos, setDatos] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const [resumen, gestion, usuarios, categorias, auditoria] = await Promise.all([
        cuentas.resumen(), cuentas.reportesGestion(), cuentas.listarUsuarios(), reportes.categorias(), cuentas.auditoria()
      ]);
      setDatos({ resumen, gestion, usuarios, categorias, auditoria });
    } catch (e) {
      toast.error(`No se pudo cargar la administración: ${e.message}`);
    }
  }, [toast]);

  useEffect(() => { cargar(); }, [cargar]);

  if (!SECCIONES[seccion]) return <Navigate to="/panel/admin/indicadores" replace />;

  return (
    <>
      <PageHeader title={SECCIONES[seccion].titulo} subtitle={SECCIONES[seccion].subtitulo} />
      {!datos ? <Spinner /> : (
        <>
          <section className="kpi-grid">
            <div className="kpi accent-green"><span>Usuarios activos</span><strong>{datos.resumen.usuarios_activos}</strong></div>
            <div className="kpi accent-blue"><span>Casos abiertos</span><strong>{datos.resumen.casos_abiertos}</strong></div>
            <div className="kpi accent-gold"><span>Entregas confirmadas</span><strong>{datos.resumen.entregas}</strong></div>
            <div className="kpi accent-red"><span>Reclamaciones pendientes</span><strong>{datos.resumen.reclamaciones_pendientes}</strong></div>
          </section>
          {seccion === 'indicadores' && <Indicadores gestion={datos.gestion} />}
          {seccion === 'usuarios' && <Usuarios usuarios={datos.usuarios} onChange={cargar} />}
          {seccion === 'categorias' && <Categorias categorias={datos.categorias} onChange={cargar} />}
          {seccion === 'auditoria' && <Auditoria eventos={datos.auditoria} />}
        </>
      )}
    </>
  );
}

// RF-018 e indicadores 4.1 del documento (ED e IRR).
function Indicadores({ gestion }) {
  const contar = (filtro) => gestion.reports.filter(filtro).reduce((s, r) => s + Number(r.cantidad), 0);
  const encontrados = contar(r => r.tipo === 'encontrado');
  const devueltos = contar(r => r.tipo === 'encontrado' && r.estado === 'devuelto');
  const perdidos = contar(r => r.tipo === 'perdido');
  const reclamos = Object.fromEntries(gestion.claims.map(c => [c.estado, Number(c.cantidad)]));
  const evaluadas = (reclamos.aprobada || 0) + (reclamos.rechazada || 0);

  const estados = Object.keys(ESTADOS);
  const tabla = ['perdido', 'encontrado'].map(tipo => ({
    tipo,
    valores: estados.map(e => gestion.reports.find(r => r.tipo === tipo && r.estado === e)?.cantidad || 0)
  }));

  return (
    <>
      <section className="kpi-grid">
        <div className="kpi"><span>Efectividad de devoluciones (ED)</span><strong>{porcentaje(devueltos, encontrados)}</strong><small>Meta ≥ 70 % · {devueltos} de {encontrados} hallazgos</small></div>
        <div className="kpi"><span>Índice de reclamos rechazados (IRR)</span><strong>{porcentaje(reclamos.rechazada || 0, evaluadas)}</strong><small>{evaluadas} reclamaciones evaluadas</small></div>
        <div className="kpi"><span>Objetos perdidos reportados</span><strong>{perdidos}</strong><small>Reportes activos e históricos</small></div>
        <div className="kpi"><span>Objetos encontrados reportados</span><strong>{encontrados}</strong><small>Incluye los ya devueltos</small></div>
      </section>

      <section className="panel">
        <h2 className="section-title">Reportes por tipo y estado</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Tipo</th>{estados.map(e => <th key={e}>{ESTADOS[e].label}</th>)}<th>Total</th></tr></thead>
            <tbody>
              {tabla.map(fila => (
                <tr key={fila.tipo}>
                  <td>{fila.tipo === 'perdido' ? 'Perdidos' : 'Encontrados'}</td>
                  {fila.valores.map((v, i) => <td key={i}>{v}</td>)}
                  <td><strong>{fila.valores.reduce((a, b) => a + Number(b), 0)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2 className="section-title">Reclamaciones por estado</h2>
        <div className="chips">
          {['en_revision', 'aprobada', 'rechazada'].map(e => (
            <span key={e}><StatusBadge estado={e} reclamo /> {reclamos[e] || 0}</span>
          ))}
        </div>
      </section>
    </>
  );
}

function Usuarios({ usuarios, onChange }) {
  const toast = useToast();
  const { user } = useAuth();
  const [texto, setTexto] = useState('');
  const [rol, setRol] = useState('');
  const [guardando, setGuardando] = useState(null);

  const lista = usuarios.filter(u => (!rol || u.rol === rol) &&
    `${u.nombre} ${u.correo} ${u.identificacion}`.toLowerCase().includes(texto.toLowerCase()));
  const conteo = useMemo(() => Object.keys(ROLES).map(r => [r, usuarios.filter(u => u.rol === r).length]), [usuarios]);

  // Solo se alterna entre Comunidad y Seguridad: nadie puede asignar ni quitar el rol de administrador.
  async function cambiarRol(u, nuevo) {
    setGuardando(u.id);
    try {
      await cuentas.cambiarRol(u.id, nuevo);
      toast.success(`Rol de ${u.nombre} actualizado a ${ROLES[nuevo]}.`);
      await onChange();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setGuardando(null);
    }
  }

  return (
    <section className="panel">
      <div className="chips role-count">
        {conteo.map(([r, n]) => <span key={r}>{ROLES[r]}: <strong>{n}</strong></span>)}
      </div>
      <div className="toolbar">
        <input type="search" aria-label="Buscar usuario" placeholder="Buscar por nombre, correo o cédula…" value={texto} onChange={e => setTexto(e.target.value)} />
        <select aria-label="Filtrar por rol" value={rol} onChange={e => setRol(e.target.value)}>
          <option value="">Todos los roles</option>
          {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Identificación</th><th>Registro</th><th>Estado</th><th>Rol</th></tr></thead>
          <tbody>
            {lista.map(u => (
              <tr key={u.id}>
                <td>{u.nombre}</td>
                <td>{u.correo}</td>
                <td className="mono">{u.identificacion}</td>
                <td>{formatearFecha(u.created_at)}</td>
                <td>{u.active ? <span className="badge badge-green">Activo</span> : <span className="badge badge-gray">Inactivo</span>}</td>
                <td>
                  {u.rol === 'administrador' ? (
                    <span className="badge badge-gray" title="El rol de administrador no se puede asignar ni modificar desde el sistema">
                      {ROLES.administrador}{u.id === user.id ? ' (tú)' : ''}
                    </span>
                  ) : (
                    <select aria-label={`Rol de ${u.nombre}`} value={u.rol} disabled={guardando === u.id}
                      onChange={e => cambiarRol(u, e.target.value)}>
                      <option value="comunidad">{ROLES.comunidad}</option>
                      <option value="seguridad">{ROLES.seguridad}</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.length && <EmptyState title="No hay usuarios que coincidan." />}
    </section>
  );
}

function Categorias({ categorias, onChange }) {
  const toast = useToast();
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function crear(e) {
    e.preventDefault();
    if (!nombre.trim()) return;
    setGuardando(true);
    try {
      await reportes.crearCategoria(nombre.trim());
      toast.success(`Categoría “${nombre.trim()}” creada.`);
      setNombre('');
      await onChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="two-col">
      <section className="panel">
        <h2 className="section-title">Categorías del sistema</h2>
        <table className="data-table">
          <thead><tr><th>Categoría</th><th>Estado</th></tr></thead>
          <tbody>{categorias.map(c => <tr key={c.id}><td>{c.nombre}</td><td><span className="badge badge-green">Activa</span></td></tr>)}</tbody>
        </table>
      </section>
      <section className="panel">
        <h2 className="section-title">Nueva categoría</h2>
        <form onSubmit={crear} className="inline-form">
          <label htmlFor="cat-nombre" className="sr-only">Nombre de la categoría</label>
          <input id="cat-nombre" value={nombre} maxLength={60} required placeholder="Ej.: Llaves" onChange={e => setNombre(e.target.value)} />
          <button className="btn btn-primary" type="submit" disabled={guardando}>Crear</button>
        </form>
        <p className="help-text">Las categorías ayudan a clasificar los reportes y a detectar coincidencias. Evita duplicados.</p>
      </section>
    </div>
  );
}

const POR_PAGINA = 25;

function Auditoria({ eventos }) {
  const [texto, setTexto] = useState('');
  const [pagina, setPagina] = useState(0);
  const lista = eventos.filter(e => `${e.usuario} ${e.evento} ${e.resultado}`.toLowerCase().includes(texto.toLowerCase()));
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const visibles = lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);

  useEffect(() => setPagina(0), [texto]);

  const tono = r => /rechaz|error|fall/i.test(r) ? 'red' : /exitoso|aprobada|devuelto|registrado|guardad/i.test(r) ? 'green' : 'gray';

  return (
    <section className="panel">
      <div className="toolbar">
        <input type="search" aria-label="Filtrar eventos" placeholder="Filtrar por usuario, evento o resultado…" value={texto} onChange={e => setTexto(e.target.value)} />
        <span className="muted">{lista.length} eventos (últimos 500)</span>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Fecha</th><th>Usuario</th><th>Evento</th><th>Resultado</th></tr></thead>
          <tbody>
            {visibles.map(e => (
              <tr key={e.id}>
                <td className="nowrap">{formatearFecha(e.created_at, true)}</td>
                <td>{e.usuario || 'Sistema'}</td>
                <td>{e.evento}</td>
                <td><span className={`badge badge-${tono(e.resultado)}`}>{e.resultado}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.length && <EmptyState title="No hay eventos que coincidan." />}
      {paginas > 1 && (
        <div className="pagination">
          <button className="btn btn-secondary btn-sm" type="button" disabled={pagina === 0} onClick={() => setPagina(p => p - 1)}>Anterior</button>
          <span>Página {pagina + 1} de {paginas}</span>
          <button className="btn btn-secondary btn-sm" type="button" disabled={pagina >= paginas - 1} onClick={() => setPagina(p => p + 1)}>Siguiente</button>
        </div>
      )}
    </section>
  );
}
