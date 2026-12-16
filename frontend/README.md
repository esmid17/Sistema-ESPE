# Frontend — Sistema de Gestión de Objetos Perdidos y Encontrados ESPE

Aplicación de una sola página (React 19 + Vite + React Router) construida a partir de la
*Formalización del proyecto* (`docs/FormalizacionProyecto_Grupo06.pdf`) y de los mockups de
[`../mockups`](../mockups).

## Ejecutar en desarrollo

Requiere Node.js 20 o superior y el backend en ejecución (Docker Compose o `python -m backend.app`).

```powershell
cd frontend
npm install
npm run dev
```

Abre `http://localhost:5173`. Vite redirige las llamadas `/api/...` al backend en
`http://127.0.0.1:5000`; para otra dirección define `VITE_BACKEND_URL` antes de `npm run dev`.

## Compilar para producción

```powershell
npm run build
```

Genera `frontend/dist`, que Flask sirve en `http://localhost:5000` (con *fallback* a `index.html`
para las rutas del cliente). La imagen Docker compila el frontend automáticamente.

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/api` | Cliente HTTP (`client.js`) y servicios agrupados por microservicio: Cuentas, Reportes y Casos (`services.js`). |
| `src/context` | Sesión y roles (`AuthContext`) y notificaciones (`ToastContext`). |
| `src/components` | Layout con navegación por rol, rutas protegidas, tarjetas de reporte y componentes de UI. |
| `src/pages` | Una página por caso de uso (tabla siguiente). |
| `src/styles` | Hoja de estilos global con la paleta institucional y diseño adaptable a móvil. |

## Pantallas y trazabilidad con los requisitos

| Ruta | Página | Actor | Requisitos | Mockup |
|---|---|---|---|---|
| `/` | Inicio: acciones rápidas, flujo del proceso, hallazgos recientes | Todos | — | — |
| `/cuentas` | Registro e inicio de sesión | Comunidad | RF-01, RF-02 | 01 |
| `/reportar` | Registrar objeto perdido/encontrado con sección privada y posibles coincidencias | Comunidad | RF-03, RF-06 | 02 |
| `/buscar` | Búsqueda con filtros por palabra, tipo, categoría, fecha y zona | Todos | RF-04, RF-05 | 03 |
| `/objetos/:id` | Detalle público, posibles coincidencias y presentación de reclamación con evidencia privada | Comunidad | RF-06, RF-09 | 04 |
| `/seguimiento/:id` | Línea de tiempo del caso: registro, custodia, reclamaciones y entrega | Todos | RF-08 | 05 |
| `/seguridad` | Revisión de reclamaciones con verificación de titularidad, recepción/traslados de custodia, entrega y acta de devolución imprimible | Seguridad | RF-010 a RF-015 | 06 |
| `/administracion` | Indicadores (ED, IRR), usuarios y roles, categorías y auditoría | Administrador | RF-016 a RF-018 | 07 |

## Controles de seguridad y privacidad aplicados en la interfaz

- Rutas restringidas por rol (RNF-01). El panel de Seguridad no está disponible para el
  administrador, que no aprueba reclamaciones (política 3.7).
- Las vistas públicas solo muestran categoría, zona, fecha y descripción general (RNF-02). El
  formulario rechaza teléfonos o correos en el título y la descripción pública.
- Aprobar una reclamación exige confirmar la verificación presencial de identidad y de las
  evidencias privadas (política 3.2). Las coincidencias se presentan como pistas, no como
  autorización de entrega.
- La entrega solo se habilita con reclamación aprobada y objeto bajo custodia activa (RF-014) y
  exige confirmar la entrega física; se genera un acta imprimible (RF-015).
- Las evidencias se validan antes de enviarse: JPG, PNG o PDF de hasta 2 MB (política 3.4).
  El servidor sigue siendo responsable de la validación definitiva (RNF-05).
