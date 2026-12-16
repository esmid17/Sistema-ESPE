import { Link } from 'react-router-dom';

export default function NoEncontrado() {
  return (
    <section className="panel narrow center">
      <h1 className="page-title">Página no encontrada</h1>
      <p>La dirección que buscas no existe.</p>
      <Link className="btn btn-primary" to="/">Volver al inicio</Link>
    </section>
  );
}
