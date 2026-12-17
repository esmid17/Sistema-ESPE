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

## Dos portales separados

La aplicación tiene dos portales con inicio de sesión y navegación propios; las vistas no se mezclan:

| Portal | Inicio de sesión | Roles | Navegación |
|---|---|---|---|
| Comunidad universitaria | `/login` (registro en `/registro`) | `comunidad` | Encabezado superior |
| Personal institucional | `/panel/login` | `seguridad`, `administrador` | Menú lateral según el rol |

- Sin sesión iniciada no se muestra ninguna pantalla del sistema: cualquier dirección lleva al
  inicio de sesión (`/login` o `/panel/login`) y, tras ingresar, se vuelve a la página solicitada.
- Cada login solo acepta las cuentas de su portal: una cuenta del personal en `/login` (o una de la
  comunidad en `/panel/login`) recibe un aviso con el enlace al acceso correcto y no inicia sesión.
- Con sesión del personal, cualquier página de la comunidad redirige al panel; con sesión de la
  comunidad, cualquier ruta `/panel/...` redirige al inicio.
- Dentro del panel, Seguridad y Administración solo ven sus propias secciones.

Esta separación es de la interfaz; el backend sigue validando el rol en cada llamada a la API.

## Pantallas y trazabilidad con los requisitos

### Portal de la comunidad

| Ruta | Página | Requisitos | Mockup |
|---|---|---|---|
| `/` | Inicio (tras iniciar sesión): acciones rápidas, flujo del proceso, hallazgos recientes | — | — |
| `/login`, `/registro` | Inicio de sesión y creación de cuenta | RF-01, RF-02 | 01 |
| `/reportar` | Registrar objeto perdido/encontrado con sección privada y posibles coincidencias | RF-03, RF-06 | 02 |
| `/buscar` | Búsqueda con filtros por palabra, tipo, categoría, fecha y zona | RF-04, RF-05 | 03 |
| `/objetos/:id` | Detalle público, posibles coincidencias y reclamación con evidencia privada | RF-06, RF-09 | 04 |
| `/seguimiento/:id` | Línea de tiempo del caso | RF-08 | 05 |

### Portal del personal (`/panel`)

| Ruta | Rol | Página | Requisitos | Mockup |
|---|---|---|---|---|
| `/panel/seguridad/reclamaciones` | Seguridad | Revisión con verificación de titularidad | RF-010, RF-011 | 06 |
| `/panel/seguridad/custodia` | Seguridad | Recepción física y traslados de custodia | RF-012, RF-013 | 06 |
| `/panel/seguridad/entregas` | Seguridad | Entrega y acta de devolución imprimible | RF-014, RF-015 | 06 |
| `/panel/seguridad/registrar` | Seguridad | Registrar hallazgo recibido en garita | RF-03 | 02 |
| `/panel/admin/indicadores` | Administrador | Reportes de gestión (ED, IRR) | RF-018 | 07 |
| `/panel/admin/usuarios` | Administrador | Usuarios y roles | RF-017 | 07 |
| `/panel/admin/categorias` | Administrador | Categorías | RF-017 | 07 |
| `/panel/admin/auditoria` | Administrador | Eventos de auditoría | RF-016 | 07 |
| `/panel/casos` | Ambos (inicio del panel) | Tablero con todos los reportes, conteo por estado y filtros | RF-04, RF-018 | 05 |
| `/panel/casos/:id` | Ambos | Caso: datos, línea de tiempo y, para Seguridad, recepción/traslado, revisión y entrega en la misma vista; el administrador solo consulta | RF-08, RF-010 a RF-015 | 05, 06 |

## Controles de seguridad y privacidad aplicados en la interfaz

- Rutas restringidas por rol (RNF-01). Las secciones de Seguridad no están disponibles para el
  administrador, que no aprueba reclamaciones (política 3.7).
- Las vistas públicas solo muestran categoría, zona, fecha y descripción general (RNF-02). El
  formulario rechaza teléfonos o correos en el título y la descripción pública.
- Aprobar una reclamación exige confirmar la verificación presencial de identidad y de las
  evidencias privadas (política 3.2). Las coincidencias se presentan como pistas, no como
  autorización de entrega.
- El estado de un objeto se calcula a partir de sus hechos (entrega, reclamaciones, custodia): un traslado no borra
  una reclamación aprobada y un reclamo rechazado devuelve el objeto a su estado anterior.
- La entrega solo se habilita con reclamación aprobada y objeto bajo custodia activa (RF-014) y
  exige confirmar la entrega física; se genera un acta imprimible (RF-015).
- Las evidencias se validan antes de enviarse: JPG, PNG o PDF de hasta 2 MB (política 3.4).
  El servidor sigue siendo responsable de la validación definitiva (RNF-05).
