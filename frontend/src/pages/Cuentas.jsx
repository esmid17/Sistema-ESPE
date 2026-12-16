import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { cuentas } from '../api/services.js';
import { homeForRole, useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field, PageHeader } from '../components/ui.jsx';

const VACIO = { nombre: '', identificacion: '', correo: '', password: '', confirmar: '' };

export default function Cuentas() {
  const { login, isAuthenticated, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [registro, setRegistro] = useState(VACIO);
  const [credenciales, setCredenciales] = useState({ correo: '', password: '' });
  const [enviando, setEnviando] = useState(null);
  const [errores, setErrores] = useState({});
  const [creada, setCreada] = useState(false);

  if (isAuthenticated) return <Navigate to={location.state?.from || homeForRole(user.rol)} replace />;

  const cambiarRegistro = e => setRegistro(r => ({ ...r, [e.target.name]: e.target.value }));

  function validarRegistro() {
    const e = {};
    if (registro.nombre.trim().length < 3) e.nombre = 'Ingresa tus nombres completos.';
    if (!/^[A-Za-z0-9-]{6,15}$/.test(registro.identificacion.trim())) e.identificacion = 'Ingresa una cédula o carnet válido (6 a 15 caracteres).';
    if (!/^[^\s@]+@espe\.edu\.ec$/i.test(registro.correo.trim())) e.correo = 'Usa tu correo institucional @espe.edu.ec.';
    if (registro.password.length < 8) e.password = 'La contraseña debe tener al menos 8 caracteres.';
    if (registro.password !== registro.confirmar) e.confirmar = 'Las contraseñas no coinciden.';
    setErrores(e);
    return !Object.keys(e).length;
  }

  async function crearCuenta(event) {
    event.preventDefault();
    if (!validarRegistro()) return;
    setEnviando('registro');
    try {
      await cuentas.registrar({
        nombre: registro.nombre.trim(),
        identificacion: registro.identificacion.trim(),
        correo: registro.correo.trim().toLowerCase(),
        password: registro.password
      });
      toast.success('Cuenta creada. Ya puedes iniciar sesión.');
      setCredenciales({ correo: registro.correo.trim().toLowerCase(), password: '' });
      setRegistro(VACIO);
      setCreada(true);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setEnviando(null);
    }
  }

  async function ingresar(event) {
    event.preventDefault();
    setEnviando('login');
    try {
      const usuario = await login(credenciales.correo.trim(), credenciales.password);
      toast.success(`Bienvenido/a, ${usuario.nombre}.`);
      navigate(location.state?.from || homeForRole(usuario.rol), { replace: true });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setEnviando(null);
    }
  }

  return (
    <>
      <PageHeader icon="♙" title="Registro e inicio de sesión"
        subtitle="Necesitas una cuenta institucional para registrar reportes y presentar reclamaciones." />

      <ol className="stepper" aria-label="Pasos para acceder">
        <li className={creada ? 'done' : 'current'}>Registro</li>
        <li className={creada ? 'current' : ''}>Inicio de sesión</li>
        <li>Verificación presencial al reclamar</li>
      </ol>

      <div className="two-col">
        <section className="panel">
          <h2 className="section-title">Crear nueva cuenta</h2>
          <form onSubmit={crearCuenta} noValidate>
            <Field label="Nombres completos" htmlFor="nombre" required>
              <input id="nombre" name="nombre" value={registro.nombre} onChange={cambiarRegistro}
                placeholder="Ej.: María José Andrade" autoComplete="name" aria-invalid={!!errores.nombre} />
              {errores.nombre && <small className="error-text">{errores.nombre}</small>}
            </Field>
            <Field label="Cédula / carnet ESPE" htmlFor="identificacion" required
              hint="Solo la ve el personal autorizado para verificar tu identidad.">
              <input id="identificacion" name="identificacion" value={registro.identificacion} onChange={cambiarRegistro}
                placeholder="1712345678" inputMode="numeric" aria-invalid={!!errores.identificacion} />
              {errores.identificacion && <small className="error-text">{errores.identificacion}</small>}
            </Field>
            <Field label="Correo institucional" htmlFor="correo" required>
              <input id="correo" name="correo" type="email" value={registro.correo} onChange={cambiarRegistro}
                placeholder="usuario@espe.edu.ec" autoComplete="email" aria-invalid={!!errores.correo} />
              {errores.correo && <small className="error-text">{errores.correo}</small>}
            </Field>
            <div className="field-row">
              <Field label="Contraseña" htmlFor="password" required>
                <input id="password" name="password" type="password" value={registro.password} onChange={cambiarRegistro}
                  placeholder="Mínimo 8 caracteres" autoComplete="new-password" aria-invalid={!!errores.password} />
                {errores.password && <small className="error-text">{errores.password}</small>}
              </Field>
              <Field label="Confirmar contraseña" htmlFor="confirmar" required>
                <input id="confirmar" name="confirmar" type="password" value={registro.confirmar} onChange={cambiarRegistro}
                  placeholder="Repite la contraseña" autoComplete="new-password" aria-invalid={!!errores.confirmar} />
                {errores.confirmar && <small className="error-text">{errores.confirmar}</small>}
              </Field>
            </div>
            <p className="help-text">Las cuentas nuevas reciben el rol de comunidad universitaria. Los roles de Seguridad y Administración los asigna un administrador.</p>
            <div className="form-actions">
              <button className="btn btn-secondary" type="button" onClick={() => { setRegistro(VACIO); setErrores({}); }}>Limpiar</button>
              <button className="btn btn-primary" type="submit" disabled={enviando === 'registro'}>
                {enviando === 'registro' ? 'Creando…' : 'Crear cuenta'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <h2 className="section-title">Iniciar sesión</h2>
          {creada && <div className="callout callout-success">Tu cuenta fue creada. Ingresa con tu contraseña.</div>}
          <form onSubmit={ingresar}>
            <Field label="Correo institucional" htmlFor="login-correo" required>
              <input id="login-correo" type="email" required value={credenciales.correo} autoComplete="username"
                onChange={e => setCredenciales(c => ({ ...c, correo: e.target.value }))} placeholder="usuario@espe.edu.ec" />
            </Field>
            <Field label="Contraseña" htmlFor="login-password" required>
              <input id="login-password" type="password" required value={credenciales.password} autoComplete="current-password"
                onChange={e => setCredenciales(c => ({ ...c, password: e.target.value }))} />
            </Field>
            <div className="form-actions">
              <button className="btn btn-primary btn-block" type="submit" disabled={enviando === 'login'}>
                {enviando === 'login' ? 'Ingresando…' : 'Ingresar'}
              </button>
            </div>
          </form>
          <div className="callout callout-muted">
            <strong>Protege tu cuenta.</strong> No compartas tu contraseña; el personal de la ESPE nunca te la pedirá.
          </div>
        </section>
      </div>
    </>
  );
}
