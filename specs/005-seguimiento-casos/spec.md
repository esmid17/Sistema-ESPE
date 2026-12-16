# Especificación: Seguimiento de casos

> Borrador as-built basado en las rutas actuales del backend. Validar requisitos y prioridad con
> `docs/FormalizacionProyecto_Grupo06.pdf` antes de considerarlo aprobado.

## User Scenarios & Testing

### User Story 1 - Consultar el estado de un objeto (Priority: P1)

Como persona interesada en un objeto, quiero consultar el estado del reporte y sus eventos asociados
para conocer el avance del caso.

#### Scenario: Consultar seguimiento de un reporte

**Given** un reporte existente  
**When** se consulta su seguimiento  
**Then** el sistema devuelve el reporte, sus reclamaciones, registros de custodia y entregas.

#### Scenario: Consultar seguimiento inexistente

**Given** un identificador que no existe  
**When** se consulta el seguimiento  
**Then** el sistema responde que el reporte no se encontró.

## Requirements

### Functional Requirements

- **FR-001**: El sistema MUST permitir consultar el seguimiento de un reporte por identificador.
- **FR-002**: El sistema MUST incluir el estado actual del reporte en el seguimiento.
- **FR-003**: El sistema MUST incluir reclamaciones, custodias y entregas asociadas al reporte.
- **FR-004**: El sistema MUST informar cuando el reporte solicitado no existe.

### Success Criteria

- **SC-001**: El seguimiento de un reporte existente devuelve sus datos y colecciones de eventos.
- **SC-002**: El seguimiento de un identificador inexistente responde con error de no encontrado.
