# Especificación: Revisión, custodia y entrega

> Borrador as-built basado en las rutas actuales del backend. Validar requisitos y prioridad con
> `docs/FormalizacionProyecto_Grupo06.pdf` antes de considerarlo aprobado.

## User Scenarios & Testing

### User Story 1 - Resolver una reclamación y entregar el objeto (Priority: P1)

Como personal de seguridad, quiero revisar reclamaciones, registrar la custodia del objeto y
registrar su entrega para cerrar el caso.

#### Scenario: Aprobar o rechazar una reclamación

**Given** una reclamación existente  
**When** seguridad o administración registra un estado permitido  
**Then** el sistema actualiza la reclamación y el estado del reporte asociado.

#### Scenario: Registrar custodia

**Given** un reporte existente y la ubicación y custodio  
**When** seguridad o administración registra su recepción  
**Then** el sistema crea una custodia activa y actualiza el estado del reporte.

#### Scenario: Entregar un objeto

**Given** una reclamación aprobada y el objeto bajo custodia activa  
**When** seguridad o administración registra los datos del receptor  
**Then** el sistema registra la entrega, desactiva la custodia y marca el reporte como devuelto.

#### Scenario: Intentar entregar sin requisitos

**Given** una reclamación no aprobada o un objeto sin custodia activa  
**When** se intenta registrar la entrega  
**Then** el sistema rechaza la operación.

## Requirements

### Functional Requirements

- **FR-001**: El sistema MUST permitir a seguridad o administración cambiar una reclamación a aprobada, rechazada o en revisión.
- **FR-002**: El sistema MUST permitir registrar la ubicación y el custodio de un reporte existente.
- **FR-003**: El sistema MUST mantener como máximo una custodia activa por reporte al registrar una nueva recepción.
- **FR-004**: El sistema MUST permitir registrar una entrega únicamente si la reclamación corresponde al reporte, está aprobada y existe custodia activa.
- **FR-005**: El sistema MUST desactivar la custodia y marcar el reporte como devuelto al completar una entrega.

### Success Criteria

- **SC-001**: Los cambios de estado de reclamación se reflejan en el reporte correspondiente.
- **SC-002**: Registrar una nueva custodia desactiva la custodia activa previa del mismo reporte.
- **SC-003**: Una entrega válida queda registrada y el reporte termina en estado devuelto.
- **SC-004**: Una entrega sin reclamación aprobada o sin custodia activa recibe un conflicto.
