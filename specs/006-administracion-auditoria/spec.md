# Especificación: Administración y auditoría

> Borrador as-built basado en las rutas actuales del backend. Validar requisitos y prioridad con
> `docs/FormalizacionProyecto_Grupo06.pdf` antes de considerarlo aprobado.

## User Scenarios & Testing

### User Story 1 - Administrar y supervisar el sistema (Priority: P1)

Como administrador, quiero gestionar categorías y roles, consultar indicadores y revisar la
auditoría para supervisar la operación del sistema.

#### Scenario: Consultar indicadores y reportes administrativos

**Given** una cuenta administradora autenticada  
**When** consulta el resumen o los reportes administrativos  
**Then** el sistema devuelve conteos de usuarios, casos, entregas y estados de reclamaciones.

#### Scenario: Crear una categoría

**Given** una cuenta administradora y un nombre de categoría no existente  
**When** crea la categoría  
**Then** el sistema la almacena y la incluye en el catálogo activo.

#### Scenario: Consultar auditoría

**Given** una cuenta administradora autenticada  
**When** solicita el registro de auditoría  
**Then** el sistema devuelve los eventos más recientes.

#### Scenario: Acceso de rol no autorizado

**Given** una cuenta sin rol de administrador  
**When** intenta realizar una acción administrativa  
**Then** el sistema deniega la solicitud.

## Requirements

### Functional Requirements

- **FR-001**: El sistema MUST permitir a administración consultar conteos de usuarios activos, casos abiertos, entregas y reclamaciones pendientes.
- **FR-002**: El sistema MUST permitir consultar reportes agrupados por tipo y estado, y reclamaciones por estado.
- **FR-003**: El sistema MUST permitir crear categorías únicas y consultar las categorías activas.
- **FR-004**: El sistema MUST permitir a administración cambiar el rol de una cuenta a comunidad, seguridad o administrador.
- **FR-005**: El sistema MUST permitir a administración consultar los últimos 500 eventos de auditoría.
- **FR-006**: El sistema MUST restringir las acciones administrativas a cuentas con rol administrador.

### Success Criteria

- **SC-001**: Los indicadores y reportes administrativos reflejan los conteos almacenados.
- **SC-002**: Una categoría nueva aparece en el catálogo y una duplicada se rechaza.
- **SC-003**: Solo una cuenta administradora puede cambiar roles o consultar auditoría.
