import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { cuentas } from '../api/services.js';
import { homeForRole, useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field } from '../components/ui.jsx';
import { CommunityShell } from '../components/AuthShell.jsx';

const VACIO = { nombre: '', identificacion: '', correo: '', password: '', confirmar: '' };

// Registro de cuentas de la comunidad universitaria (RF-01). Las cuentas nuevas reciben el rol "comunidad".
export default function Registro() {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);

  if (isAuthenticated) return <Navigate to={homeForRole(user.rol)} replace />;

  const cambiar = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  function validar() {
    const e = {};
    if (form.nombre.trim().length < 3) e.nombre = 'Ingresa tus nombres completos.';
    if (!/^[A-Za-z0-9-]{6,15}$/.test(form.identificacion.trim())) e.identificacion = 'Ingresa una cédula o carnet válido (6 a 15 caracteres).';
    if (!/^[^\s@]+@espe\.edu\.ec$/i.test(form.correo.trim())) e.correo = 'Usa tu correo institucional @espe.edu.ec.';
    if (form.password.length < 8) e.password = 'La contraseña debe tener al menos 8 caracteres.';
    if (form.password !== form.confirmar) e.confirmar = 'Las contraseñas no coinciden.';
    setErrores(e);
    return !Object.keys(e).length;
  }

  async function crear(event) {
    event.preventDefault();
    if (!validar()) return;
    setEnviando(true);
    try {
      const correo = form.correo.trim().toLowerCase();
      await cuentas.registrar({
        nombre: form.nombre.trim(),
        identificacion: form.identificacion.trim(),
        correo,
        password: form.password
      });
      toast.success('Cuenta creada correctamente.');
      navigate('/login', { replace: true, state: { ...location.state, registrado: true, correo } });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setEnviando(false);
    }
  }

  const error = campo => errores[campo] && <small className="error-text">{errores[campo]}</small>;

  return (
    <CommunityShell>
      <h2>Crear cuenta</h2>
      <p className="muted">Usa tu correo institucional. Necesitas una cuenta para acceder al sistema.</p>
      <form onSubmit={crear} noValidate>
        <Field label="Nombres completos" htmlFor="nombre" required>
          <input id="nombre" name="nombre" value={form.nombre} onChange={cambiar} autoComplete="name"
            placeholder="Ej.: María José Andrade" aria-invalid={!!errores.nombre} />
          {error('nombre')}
        </Field>
        <div className="field-row">
          <Field label="Cédula / carnet ESPE" htmlFor="identificacion" required
            hint="Solo la ve el personal autorizado para verificar tu identidad.">
            <input id="identificacion" name="identificacion" value={form.identificacion} onChange={cambiar}
              placeholder="1712345678" inputMode="numeric" aria-invalid={!!errores.identificacion} />
            {error('identificacion')}
          </Field>
          <Field label="Correo institucional" htmlFor="correo" required>
            <input id="correo" name="correo" type="email" value={form.correo} onChange={cambiar}
              placeholder="usuario@espe.edu.ec" autoComplete="email" aria-invalid={!!errores.correo} />
            {error('correo')}
          </Field>
        </div>
        <div className="field-row">
          <Field label="Contraseña" htmlFor="password" required>
            <input id="password" name="password" type="password" value={form.password} onChange={cambiar}
              placeholder="Mínimo 8 caracteres" autoComplete="new-password" aria-invalid={!!errores.password} />
            {error('password')}
          </Field>
          <Field label="Confirmar contraseña" htmlFor="confirmar" required>
            <input id="confirmar" name="confirmar" type="password" value={form.confirmar} onChange={cambiar}
              placeholder="Repite la contraseña" autoComplete="new-password" aria-invalid={!!errores.confirmar} />
            {error('confirmar')}
          </Field>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <p className="auth-switch">¿Ya tienes cuenta? <Link to="/login" state={location.state}>Inicia sesión</Link></p>
    </CommunityShell>
  );
}
