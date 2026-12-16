// Logo institucional (frontend/public/espe_logo.png). Tiene texto oscuro: va sobre fondo blanco.
export default function Logo({ className = 'brand-logo' }) {
  return <img src="/espe_logo.png" alt="ESPE — Universidad de las Fuerzas Armadas" className={className} />;
}
