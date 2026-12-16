import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field } from './ui.jsx';

// Formulario de inicio de sesión compartido por los dos portales.
// Cada portal indica qué roles acepta; una cuenta de otro tipo recibe un aviso y no inicia sesión.
export default function LoginForm({ roles, onSuccess, correoInicial = '', idPrefix = 'login', footer }) {
  const { login } = useAuth();
  const toast = useToast();
  const [correo, setCorreo] = useState(correoInicial);
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  async function ingresar(event) {
    event.preventDefault();
    setError(null);
    if (!correo.trim() || !password) {
      setError({ message: 'Ingresa tu correo institucional y tu contraseña.' });
      return;
    }
    setEnviando(true);
    try {
      const usuario = await login(correo.trim().toLowerCase(), password, roles);
      toast.success(`Bienvenido/a, ${usuario.nombre}.`);
      onSuccess(usuario);
    } catch (e) {
      setPassword('');
      setError(e);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={ingresar} noValidate>
      {error && (
        <div className="callout callout-error" role="alert">
          {error.message}
          {error.rol && footer?.(error.rol)}
        </div>
      )}
      <Field label="Correo institucional" htmlFor={`${idPrefix}-correo`} required>
        <input id={`${idPrefix}-correo`} type="email" value={correo} autoComplete="username" autoFocus
          onChange={e => setCorreo(e.target.value)} placeholder="usuario@espe.edu.ec" />
      </Field>
      <Field label="Contraseña" htmlFor={`${idPrefix}-password`} required>
        <div className="password-field">
          <input id={`${idPrefix}-password`} type={verPassword ? 'text' : 'password'} value={password}
            autoComplete="current-password" onChange={e => setPassword(e.target.value)} />
          <button type="button" className="password-toggle" onClick={() => setVerPassword(v => !v)}
            aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={verPassword}>
            {verPassword ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      </Field>
      <button className="btn btn-primary btn-block" type="submit" disabled={enviando}>
        {enviando ? 'Ingresando…' : 'Iniciar sesión'}
      </button>
    </form>
  );
}
