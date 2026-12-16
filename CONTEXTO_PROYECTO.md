# Contexto y estructura del Sistema ESPE

Este documento orienta a desarrolladores y asistentes de IA. El código y las pruebas son la
referencia para comprobar el comportamiento actual; las especificaciones describen los
requisitos, pero no sustituyen esa comprobación.

## Objetivo y flujo

El proyecto gestiona objetos perdidos y encontrados de la comunidad universitaria ESPE.
El flujo principal comprende el registro o la búsqueda de un objeto, una reclamación con
evidencias privadas, la revisión por Seguridad, la custodia, la entrega y el seguimiento.
Administración consulta indicadores y auditoría y gestiona usuarios, roles y categorías.

Hay dos accesos: el portal de comunidad (`/login` y `/registro`) y el portal institucional
(`/panel/login`). Los roles son `comunidad`, `seguridad` y `administrador`. El registro público
asigna `comunidad`; el backend debe seguir verificando permisos aunque el frontend oculte rutas.

## Tecnologías y arquitectura

- **Frontend:** React, React Router y Vite.
- **Backend:** Python y Flask; PostgreSQL para la ejecución normal y SQLite temporal para pruebas.
- **Infraestructura:** Docker Compose ejecuta PostgreSQL, la web y tres servicios HTTP.
- **Métricas:** archivos CSV/JSON y herramientas Speckit/COCOMO II para medir esfuerzo y estimar.

La aplicación Flask principal, en el puerto `5000`, sirve el frontend compilado y todas las
rutas API. Los tres microservicios son aplicaciones Flask que exponen subconjuntos de las
mismas funciones de `backend/app.py`; no son tres implementaciones independientes y comparten
la base de datos. El frontend usa rutas relativas `/api/...` hacia la aplicación principal por
defecto; Vite las redirige al puerto `5000` durante el desarrollo.

| Servicio | Puerto | Responsabilidad |
|---|---:|---|
| Web/API principal | 5000 | Frontend compilado y API completa, incluida la de métricas. |
| Cuentas | 5001 | Registro, autenticación, roles, administración y auditoría. |
| Reportes | 5002 | Categorías y registro, consulta y búsqueda de objetos. |
| Casos | 5003 | Reclamaciones, evidencias, revisión, custodia, entrega y seguimiento. |

## Directorios y archivos

| Ruta | Contenido y función |
|---|---|
| `README.md` | Inicio, servicios, configuración, pruebas y API de métricas. |
| `backend/app.py` | Tablas, conexión a datos, autorización, lógica y rutas Flask, incluida la selección de endpoints para microservicios. |
| `backend/microservice.py` | Punto de entrada para iniciar cada microservicio. |
| `backend/test_app.py` | Pruebas de cuentas, métricas y flujo de reportes/casos; incluye una prueba PostgreSQL opcional. |
| `frontend/src/App.jsx` | Definición de rutas, portales y restricciones de acceso de la interfaz. |
| `frontend/src/pages/` | Pantallas de comunidad, Seguridad y Administración. |
| `frontend/src/components/` | Componentes reutilizables, diseños de portales y protección de rutas. |
| `frontend/src/api/` | Cliente HTTP y operaciones de cuentas, reportes y casos. |
| `frontend/src/context/`, `hooks/`, `styles/` | Sesión y notificaciones, hooks y estilos globales. |
| `frontend/README.md` | Detalle de rutas, pantallas y ejecución del frontend. |
| `mockups/` | Prototipos HTML originales; son referencia, no el frontend React en producción. |
| `specs/` | Especificaciones y tareas de cuentas, reportes, reclamaciones, custodia, seguimiento y administración. |
| `docs/` | Documentos PDF de formalización y estimación. |
| `metricas/` | Configuración, factores COCOMO y registros de sesiones y esfuerzo. |
| `speckit-metricas-main/` | Extensión de métricas: comandos, scripts, datos, documentación y pruebas. |
| `.specify/` | Archivos de configuración y extensiones utilizados por Speckit; el backend consulta allí datos COCOMO. |
| `docker-compose.yml`, `Dockerfile` | Servicios, volúmenes y construcción de la imagen con el frontend compilado. |
| `.env.example` | Plantilla de configuración local; `.env` contiene secretos y no debe subirse. |
| `requirements.txt`, `requirements-dev.txt`, `pyproject.toml` | Dependencias Python y configuración de análisis estático. |

## Datos y precauciones

- PostgreSQL y las evidencias adjuntas usan volúmenes de Docker. `docker compose down` conserva
  esos datos; agregar `-v` los elimina.
- Las métricas se leen y escriben en archivos de `metricas/`. Compose no monta ese directorio
  como volumen, por lo que los cambios dentro de un contenedor no están garantizados al
  recrearlo ni se comparten automáticamente entre contenedores.
- Las cuentas iniciales de administración y Seguridad se crean cuando la tabla de usuarios está
  vacía, con contraseñas configuradas en `.env`; cambiar después esas variables no cambia
  automáticamente las contraseñas ya guardadas.
- Las evidencias y los detalles privados no deben exponerse como información pública. La
  aprobación de reclamaciones pertenece a Seguridad, no a Administración.
- La estimación COCOMO sin modelo calibrado admite KSLOC como resultado exploratorio; otras
  medidas requieren calibración. Véase `README.md` para los detalles de la API.

## Ejecución y comprobación

Sigue los pasos de configuración de `.env` en `README.md` y ejecuta:

```powershell
docker compose up --build -d
docker compose ps
curl.exe http://localhost:5000/api/health
docker compose exec web python -m unittest backend.test_app -v
```

La prueba de integración PostgreSQL se omite si no se configura `TEST_DATABASE_URL`; el resto
de la suite utiliza SQLite temporal. Para análisis estático y desarrollo del frontend, consulta
los comandos de los README correspondientes.
