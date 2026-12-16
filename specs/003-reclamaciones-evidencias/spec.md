# Especificación: Reclamaciones y evidencias

> Borrador as-built basado en las rutas actuales del backend. Validar requisitos y prioridad con
> `docs/FormalizacionProyecto_Grupo06.pdf` antes de considerarlo aprobado.

## User Scenarios & Testing

### User Story 1 - Reclamar un objeto y adjuntar evidencia (Priority: P1)

Como persona que reconoce un objeto encontrado, quiero enviar una reclamación y adjuntar evidencia
para que el personal autorizado pueda revisarla.

#### Scenario: Enviar una reclamación

**Given** una persona autenticada y un reporte existente  
**When** proporciona el motivo y la descripción de su reclamación  
**Then** el sistema crea la reclamación en revisión y actualiza el estado del reporte.

#### Scenario: Adjuntar evidencia permitida

**Given** una reclamación existente y un archivo JPG, PNG o PDF dentro del límite de carga  
**When** una persona autenticada adjunta el archivo  
**Then** el sistema almacena la evidencia y la vincula con la reclamación.

#### Scenario: Adjuntar un tipo de archivo no permitido

**Given** una reclamación existente  
**When** se intenta adjuntar un archivo de otro tipo  
**Then** el sistema rechaza la carga.

## Requirements

### Functional Requirements

- **FR-001**: El sistema MUST permitir a una persona autenticada reclamar un reporte existente con motivo y descripción.
- **FR-002**: El sistema MUST asignar un identificador a la reclamación y establecer su estado inicial en revisión.
- **FR-003**: El sistema MUST permitir adjuntar archivos JPG, JPEG, PNG o PDF como evidencia.
- **FR-004**: El sistema MUST rechazar archivos con extensiones no permitidas y limitar el tamaño de carga a 10 MB.
- **FR-005**: El sistema MUST guardar la referencia de la evidencia asociada a la reclamación.

### Success Criteria

- **SC-001**: Una reclamación válida queda asociada al reporte y aparece en estado en revisión.
- **SC-002**: Las extensiones de evidencia permitidas se aceptan y otras extensiones se rechazan.
- **SC-003**: Una reclamación para un reporte inexistente no se crea.
