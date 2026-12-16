# Mockups (prototipo navegable)

Prototipos HTML originales del sistema, ordenados según el flujo del proceso de negocio
(cuenta → reporte → búsqueda → reclamación → seguimiento → custodia/entrega → auditoría) y
vinculados con las secciones de la *Formalización del proyecto* (`docs/FormalizacionProyecto_Grupo06.pdf`).

| # | Archivo | Sección del documento | Actor | Requisitos |
|---|---|---|---|---|
| 01 | [01-cuentas.html](01-cuentas.html) | 5.3 Registro y verificación de cuentas | Comunidad universitaria | RF-01, RF-02 |
| 02 | [02-registro-objeto.html](02-registro-objeto.html) | 5.1 Registro de objeto | Comunidad universitaria | RF-03 |
| 03 | [03-busqueda.html](03-busqueda.html) | 5.4 Búsqueda y consulta de objetos | Comunidad universitaria | RF-04, RF-05, RF-06 |
| 04 | [04-reclamaciones.html](04-reclamaciones.html) | 5.5 Presentación de reclamaciones | Comunidad universitaria | RF-09 |
| 05 | [05-seguimiento.html](05-seguimiento.html) | Seguimiento del caso (caso de uso) | Comunidad / Seguridad | RF-07, RF-08 |
| 06 | [06-gestion-seguridad.html](06-gestion-seguridad.html) | 5.2 Gestión y devolución | Personal de Seguridad | RF-010 a RF-015 |
| 07 | [07-administracion-auditoria.html](07-administracion-auditoria.html) | 5.6 Administración y auditoría | Administrador | RF-016 a RF-018 |

`assets/` contiene la hoja de estilos compartida (`estilos.css`), el cliente de la API usado por los
prototipos (`api.js`) y la primera versión del prototipo que guardaba datos en `localStorage`
(`app-localstorage.js`, ya no se carga en ninguna página).

La aplicación definitiva está en [`frontend/`](../frontend); estos archivos se conservan como
referencia de diseño.
