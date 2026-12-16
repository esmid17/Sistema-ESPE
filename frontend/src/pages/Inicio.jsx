import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { reportes } from '../api/services.js';
import { useAuth, homeForRole } from '../context/AuthContext.jsx';
import ReportCard from '../components/ReportCard.jsx';
import { EmptyState, Spinner } from '../components/ui.jsx';

const PASOS = [
  { n: 1, titulo: 'Reporta', texto: 'Registra el objeto perdido o encontrado con categoría, fecha aproximada y zona del campus.' },
  { n: 2, titulo: 'Busca coincidencias', texto: 'Consulta los reportes con filtros. Los reportes sin coincidencia permanecen activos.' },
  { n: 3, titulo: 'Reclama', texto: 'Aporta evidencias privadas de propiedad: marcas, contenido o número de serie.' },
  { n: 4, titulo: 'Verificación', texto: 'Seguridad compara las evidencias y verifica tu identidad de forma presencial.' },
  { n: 5, titulo: 'Entrega con constancia', texto: 'La devolución se registra con fecha, responsable y acta digital.' }
];

export default function Inicio() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [recientes, setRecientes] = useState(null);

  useEffect(() => {
    reportes.buscar({ tipo: 'encontrado' })
      .then(lista => setRecientes(lista.filter(r => r.estado !== 'devuelto').slice(0, 4)))
      .catch(() => setRecientes([]));
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">Universidad de las Fuerzas Armadas ESPE · Campus matriz</p>
          <h1>¿Perdiste o encontraste algo en el campus?</h1>
          <p>
            Un único lugar para reportar, buscar y recuperar pertenencias de forma segura.
            Sin publicar teléfonos ni correos: la entrega siempre la autoriza el personal de Seguridad.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-light" to="/reportar?tipo=perdido">Perdí un objeto</Link>
            <Link className="btn btn-outline-light" to="/reportar?tipo=encontrado">Encontré un objeto</Link>
          </div>
        </div>
        <form className="hero-search" role="search" onSubmit={e => {
          e.preventDefault();
          const q = new FormData(e.currentTarget).get('q').trim();
          navigate(q ? `/buscar?q=${encodeURIComponent(q)}` : '/buscar');
        }}>
          <label htmlFor="hero-q">Buscar en los reportes</label>
          <div className="input-group">
            <input id="hero-q" name="q" type="search" placeholder="Ej.: laptop, mochila, cédula…" />
            <button className="btn btn-primary" type="submit">Buscar</button>
          </div>
          <small>También puedes consultar el estado de un caso en <Link to="/seguimiento">Seguimiento</Link>.</small>
        </form>
      </section>

      {user && user.rol !== 'comunidad' && (
        <div className="callout callout-info">
          Has iniciado sesión como {user.rol === 'seguridad' ? 'personal de Seguridad' : 'administrador'}.{' '}
          <Link to={homeForRole(user.rol)}>Ir a tu panel</Link>
        </div>
      )}

      <section className="section">
        <h2 className="section-heading">¿Cómo funciona?</h2>
        <ol className="steps">
          {PASOS.map(paso => (
            <li key={paso.n} className="step-card">
              <span className="step-number">{paso.n}</span>
              <h3>{paso.titulo}</h3>
              <p>{paso.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <div className="section-heading-row">
          <h2 className="section-heading">Objetos encontrados recientemente</h2>
          <Link to="/buscar?tipo=encontrado" className="link-more">Ver todos →</Link>
        </div>
        {recientes === null ? <Spinner /> : recientes.length ? (
          <div className="report-list">
            {recientes.map(report => <ReportCard key={report.id} report={report} />)}
          </div>
        ) : (
          <EmptyState title="Aún no hay objetos encontrados publicados.">
            Si encontraste algo, regístralo y entrégalo en la garita de Seguridad más cercana.
          </EmptyState>
        )}
      </section>

      <section className="section info-grid">
        <div className="panel">
          <h3>Tu privacidad primero</h3>
          <p>Las vistas públicas solo muestran categoría, zona, fecha y una descripción general. Los detalles privados y las evidencias solo los revisa Seguridad.</p>
        </div>
        <div className="panel">
          <h3>Una coincidencia no es una entrega</h3>
          <p>Que dos reportes se parezcan es solo una pista. Para recibir un objeto debes reclamarlo y verificar tu identidad presencialmente.</p>
        </div>
        <div className="panel">
          <h3>Trazabilidad completa</h3>
          <p>Cada recepción, traslado, decisión y entrega queda registrada con fecha, responsable y resultado.</p>
        </div>
      </section>
    </>
  );
}
