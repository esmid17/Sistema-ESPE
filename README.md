"# Sistema ESPE

## Estado actual

El proyecto está levantado y listo para probarse localmente con Docker Compose:

- Web y frontend compilado: http://localhost:5000
- API principal y salud: http://localhost:5000/api/health
- Microservicio de cuentas: http://localhost:5001
- Microservicio de reportes: http://localhost:5002
- Microservicio de reclamaciones/casos: http://localhost:5003
- PostgreSQL: `127.0.0.1:55432` en esta ejecución local

Está implementado el flujo completo de objetos perdidos y encontrados: registro e inicio de
sesión, roles comunitario/seguridad/administrador, reportes y búsqueda, reclamaciones con
evidencias privadas, revisión, custodia, entregas con acta, seguimiento, auditoría, categorías,
indicadores y gestión de usuarios. También incluye API de métricas, sesiones SDD y estimación
COCOMO II, con frontend React responsivo y separación entre el portal comunitario y el panel
institucional.

Las cuentas iniciales se crean al arrancar por primera vez. Sus correos son
`admin@espe.edu.ec` y `seguridad@espe.edu.ec`; las contraseñas se leen exclusivamente de
`.env`. Todas las cuentas creadas desde el registro público reciben inicialmente el rol
`comunidad`.

## Inicio rápido

Si Docker Desktop ya está iniciado:

```powershell
docker compose up --build
```

Abre http://localhost:5000. Para volver a levantar los servicios ya construidos:

```powershell
docker compose up -d
```

Para detenerlos sin borrar la base ni las evidencias:

```powershell
docker compose down
```

Esta configuración usa `.env`, que está excluido de Git. No se debe compartir ni subir a
repositorios. Si el puerto PostgreSQL `5432` está ocupado o bloqueado localmente,
`POSTGRES_PORT` puede apuntar a otro puerto, como `55432`.

## Documentación del proyecto

- [Contexto y estructura para desarrolladores e IA](CONTEXTO_PROYECTO.md)
- [Formalización del proyecto](<docs/FormalizacionProyecto_Grupo06.pdf>)
- [Prompt de estimación](<docs/Promt Estimacion proyecto.pdf>)

## Frontend y mockups

- [`frontend/`](frontend): aplicación web (React + Vite) con las pantallas de cuentas, registro,
  búsqueda, reclamaciones, seguimiento, panel de Seguridad y administración. Consulta su
  [README](frontend/README.md) para ejecutarla en desarrollo.
- [`mockups/`](mockups): prototipos HTML originales, numerados según el flujo del proceso y
  vinculados a las secciones del documento de formalización.

## Backend de métricas Speckit / COCOMO II

El backend expone una API para completar la configuración del proyecto, calificar los factores
COCOMO, registrar sesiones SDD y consultar resúmenes o estimaciones. Requiere iniciar sesión con
un usuario de rol administrador; envía el token de `/api/users/login` como
`Authorization: Bearer <token>`. El token está firmado con `SECRET_KEY` y caduca a las 8 horas
(configurable con `TOKEN_MAX_AGE_SECONDS`); al cambiar `SECRET_KEY` se cierran todas las sesiones.

El equipo está configurado con 2 integrantes según los datos proporcionados. La tarifa
`costo_hora_humano` permanece en 0; actualízala si se deben estimar costos humanos.
Las horas históricas agregadas sin desglose se guardan en `horas_historicas_sin_desglose`; cuentan
para el esfuerzo total del proyecto, pero no se atribuyen a sesiones, fases o funcionalidades.
Las estimaciones retrospectivas pueden guardarse en `metricas/sesiones-estimadas.csv`; se exportan
como `registro-esfuerzo-estimado.csv` aparte y no se suman al registro real ni a la calibración.

| Método | Ruta | Uso |
|---|---|---|
| `GET`, `PUT` | `/api/metrics/config` | Consultar o actualizar `metricas/config.json`. |
| `GET`, `PUT` | `/api/metrics/factors` | Consultar calificaciones o guardar los factores de `000-proyecto`/una funcionalidad. |
| `GET`, `POST` | `/api/metrics/sessions` | Consultar/registrar sesiones CSV compatibles con Speckit. |
| `GET` | `/api/metrics/summary` | Consultar esfuerzo, costos, fases, líneas y desperdicio declarado acumulados. |
| `POST` | `/api/metrics/estimate` | Calcular esfuerzo, tiempo y costo con COCOMO II estándar o el modelo calibrado. |

Ejemplo de registro de sesión:

```json
{
  "desarrollador": "dev-1",
  "fecha": "2026-12-10",
  "inicio": "08:00",
  "fin": "10:30",
  "minutos_pausa": 15,
  "funcionalidad": "001-autenticacion",
  "fase": "implementar",
  "actividad": "Implementación de inicio de sesión",
  "herramienta": "copilot",
  "modelo_ia": "identificador-exacto-del-modelo",
  "nivel_razonamiento": "medium"
}
```

`horas_humano` se calcula con el intervalo y las pausas si la sesión no supera
`max_horas_sesion_automatica`; para sesiones mayores debe enviarse explícitamente. Las métricas se
guardan en `metricas/sesiones/` y `metricas/factores-cocomo.csv`, por lo que también pueden
consumirse con los scripts existentes `recolectar.ps1` y `calibrar.ps1`.

Ejemplo de estimación sobre KSLOC:

```json
{
  "tamano": 1.5,
  "medida": "ksloc",
  "funcionalidad": "001-autenticacion",
  "incluir_transversal": false
}
```

Si existe `metricas/salidas/modelo-estimacion.json`, la API usa sus ecuaciones calibradas para
medidas disponibles. Si todavía no hay modelo calibrado, solo permite KSLOC con los coeficientes
estándar COCOMO II.2000 e identifica el resultado como exploratorio. Las medidas como requisitos,
escenarios, historias, tareas y Puntos de Tarea requieren recolectar datos y calibrar primero.

Las rutas de métricas no reemplazan el flujo de reportes, reclamaciones, custodia y entrega del
sistema de objetos perdidos y encontrados; se mantienen separadas y requieren rol administrador.

## Aplicación y microservicios

El sistema se divide en tres servicios HTTP. El entorno de ejecución usa PostgreSQL mediante Docker
Compose; la suite de pruebas usa bases SQLite temporales aisladas.

| Servicio | Responsabilidad | Puerto |
|---|---|---:|
| Cuentas (MS1) | Registro, autenticación, gestión de roles y administración | 5001 |
| Reportes (MS2) | Categorías y búsqueda/registro de objetos | 5002 |
| Casos (MS3) | Reclamaciones, evidencias, revisión, custodia, entregas y seguimiento | 5003 |

### Entorno local con PostgreSQL (Docker)

Requiere Docker Desktop con Compose. Copia `.env.example` a `.env` y reemplaza los valores de
`POSTGRES_PASSWORD`, `SECRET_KEY`, `INITIAL_ADMIN_PASSWORD` e `INITIAL_SECURITY_PASSWORD` por
valores propios. El archivo `.env` está excluido de Git y del contexto de Docker. Levanta PostgreSQL,
la web y los tres microservicios:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

La aplicación web (frontend compilado en la imagen) estará en `http://localhost:5000`; los microservicios en los puertos 5001–5003.
PostgreSQL estará disponible en el puerto configurado por `POSTGRES_PORT` (`5432` por defecto y
`55432` en esta ejecución local). La base PostgreSQL y las evidencias adjuntas persisten en
volúmenes Docker. Los puertos se enlazan por defecto a
`127.0.0.1`. Para detener los servicios conserva los datos con `docker compose down`;
`docker compose down -v` también elimina los datos persistidos.

El backend crea las tablas e inserta las cuentas iniciales al iniciar por primera vez; las
contraseñas se leen de las variables del archivo local `.env`. La conexión también puede configurarse
fuera de Compose con `DATABASE_URL` o las variables estándar de libpq (`PGHOST`, `PGPORT`,
`PGDATABASE`, `PGUSER`, `PGPASSWORD`). La aplicación no crea una base SQLite como alternativa.

Las cuentas nuevas reciben siempre el rol `comunidad`; seguridad y administración requieren
asignación por una cuenta administradora.

### Verificación de Microservicio 1

Instala las dependencias de desarrollo y ejecuta análisis estático, pruebas unitarias y de
integración:

```powershell
python -m pip install -r requirements-dev.txt
python -m ruff check backend
python -m unittest backend.test_app -v
```

La suite comprueba registro y autenticación de cuentas, rechazo de roles privilegiados y el flujo
integrado de reportes, reclamaciones, custodia y entrega entre los tres servicios. Estas mismas
verificaciones se ejecutan en GitHub Actions.
