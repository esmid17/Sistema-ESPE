import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { cuentas } from '../api/services.js';
import { homeForRole, useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field } from '../components/ui.jsx';
import { CommunityShell } from '../components/AuthShell.jsx';

const VACIO = { nombre: '', identificacion: '', correo: '', password: '', confirmar: '' };

export default function Registro() {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [correoPendiente, setCorreoPendiente] = useState('');
  const [codigo, setCodigo] = useState('');
  const [verificando, setVerificando] = useState(false);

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
      toast.success('Cuenta creada. Revisa tu bandeja de correo para obtener el código de 6 dígitos.');
      setCorreoPendiente(correo);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setEnviando(false);
    }
  }

  async function confirmarCodigo(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(codigo.trim())) {
      toast.error('Ingresa el código numérico de 6 dígitos.');
      return;
    }
    setVerificando(true);
    try {
      await cuentas.verificarCorreo(correoPendiente, codigo.trim());
      toast.success('Correo verificado. Ya puedes iniciar sesión.');
      navigate('/login', { replace: true, state: { ...location.state, registrado: true, correo: correoPendiente } });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setVerificando(false);
    }
  }

  async function reenviar() {
    setVerificando(true);
    try {
      await cuentas.reenviarCodigo(correoPendiente);
      toast.success('Se envió un nuevo código de 6 dígitos.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setVerificando(false);
    }
  }

  const error = campo => errores[campo] && <small className="error-text">{errores[campo]}</small>;

  if (correoPendiente) {
    return (
      <CommunityShell>
        <h2>Verificación de correo</h2>
        <div className="callout callout-info">
          Enviamos un código de 6 dígitos a <strong>{correoPendiente}</strong>. Expira en 10 minutos.
        </div>
        <form onSubmit={confirmarCodigo} noValidate>
          <Field label="Código de verificación (6 dígitos)" htmlFor="codigo" required>
            <input id="codigo" name="codigo" inputMode="numeric" maxLength={6} value={codigo}
              onChange={e => setCodigo(e.target.value.replace(/\D/g, ''))} placeholder="123456" autoFocus />
          </Field>
          <div className="form-actions">
            <button className="btn btn-primary btn-block" type="submit" disabled={verificando}>
              {verificando ? 'Verificando…' : 'Verificar cuenta'}
            </button>
          </div>
        </form>
        <p className="auth-switch">
          ¿No recibiste el código?{' '}
          <button type="button" className="link-more" onClick={reenviar} disabled={verificando}>
            Reenviar código
          </button>
        </p>
      </CommunityShell>
    );
  }

  return (
    <CommunityShell>
      <h2>Crear cuenta</h2>
      <p className="muted">Usa tu correo institucional. Necesitas verificarlo para acceder al sistema.</p>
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
