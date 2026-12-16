# Especificación: Cuentas de usuario

> Borrador as-built basado en las rutas actuales del backend. Validar requisitos y prioridad con
> `docs/FormalizacionProyecto_Grupo06.pdf` antes de considerarlo aprobado.

## User Scenarios & Testing

### User Story 1 - Crear e iniciar sesión en una cuenta (Priority: P1)

Como integrante de la comunidad ESPE, quiero registrar una cuenta institucional e iniciar sesión
para poder utilizar las funciones protegidas del sistema.

#### Scenario: Registro válido

**Given** una persona con identificación y correo institucional no registrados  
**When** envía nombre, identificación, correo `@espe.edu.ec` y contraseña de al menos 8 caracteres  
**Then** el sistema crea la cuenta con rol de comunidad y responde con su identificador.

#### Scenario: Registro con datos inválidos o duplicados

**Given** datos obligatorios incompletos, correo no institucional, contraseña corta o una cuenta duplicada  
**When** la persona envía el registro  
**Then** el sistema rechaza la solicitud e informa el error.

#### Scenario: Inicio de sesión válido e inválido

**Given** una cuenta activa  
**When** se envían credenciales válidas o inválidas  
**Then** el sistema entrega un token para las credenciales válidas y rechaza las inválidas.

## Requirements

### Functional Requirements

- **FR-001**: El sistema MUST permitir registrar cuentas con nombre, identificación, correo y contraseña.
- **FR-002**: El sistema MUST aceptar únicamente correos terminados en `@espe.edu.ec` y contraseñas de al menos 8 caracteres.
- **FR-003**: El sistema MUST impedir que una identificación o correo ya registrados se utilicen en otra cuenta.
- **FR-004**: El sistema MUST autenticar cuentas activas y rechazar credenciales incorrectas.
- **FR-005**: El sistema MUST registrar el resultado de los intentos de inicio de sesión en la auditoría.

### Success Criteria

- **SC-001**: Un registro válido crea exactamente una cuenta con rol inicial de comunidad.
- **SC-002**: Los registros inválidos y duplicados reciben una respuesta de error y no crean otra cuenta.
- **SC-003**: Un inicio de sesión válido entrega un token; uno inválido responde con error de autenticación.
