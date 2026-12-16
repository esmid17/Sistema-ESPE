# Especificación: Reportes de objetos perdidos y encontrados

> Borrador as-built basado en las rutas actuales del backend. Validar requisitos y prioridad con
> `docs/FormalizacionProyecto_Grupo06.pdf` antes de considerarlo aprobado.

## User Scenarios & Testing

### User Story 1 - Registrar y consultar objetos (Priority: P1)

Como integrante de la comunidad ESPE, quiero reportar un objeto perdido o encontrado y buscar
reportes para facilitar su localización.

#### Scenario: Crear un reporte

**Given** una persona autenticada y los datos obligatorios del objeto  
**When** registra un objeto perdido o encontrado  
**Then** el sistema genera un código de reporte y lo guarda con estado inicial nuevo.

#### Scenario: Buscar reportes

**Given** reportes registrados  
**When** una persona consulta por tipo, categoría, zona, fecha o texto  
**Then** el sistema devuelve los reportes que coinciden con los filtros.

#### Scenario: Consultar un reporte inexistente

**Given** un código que no corresponde a un reporte  
**When** se consulta el reporte  
**Then** el sistema responde que no se encontró.

## Requirements

### Functional Requirements

- **FR-001**: El sistema MUST permitir crear reportes de tipo perdido o encontrado con categoría, título, fecha, zona y descripción.
- **FR-002**: El sistema MUST generar un identificador único para cada reporte y asignarle un estado inicial.
- **FR-003**: El sistema MUST permitir filtrar los reportes por tipo, categoría, zona y fecha.
- **FR-004**: El sistema MUST permitir buscar reportes por texto en título, descripción o identificador.
- **FR-005**: El sistema MUST permitir consultar un reporte por identificador.
- **FR-006**: El sistema MUST mantener los detalles privados fuera de las respuestas públicas de consulta.

### Success Criteria

- **SC-001**: Un reporte válido queda almacenado con código único y estado inicial nuevo.
- **SC-002**: Las consultas con filtros devuelven únicamente resultados que cumplen los filtros solicitados.
- **SC-003**: Un identificador inexistente produce una respuesta de no encontrado.
