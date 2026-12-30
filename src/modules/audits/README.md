# Auditorías operativas

Dos formularios reales de Deca (en `docs/plantillas-deca-reales/`), con el mismo motor:

| Formulario | Ruta | Ítems | Respuestas |
|---|---|---|---|
| Auditoría de frentes de trabajo (R-03 PS-04 Rev 00) | `/auditorias/frentes` | 30 en 7 bloques | SI CUMPLE / NO CUMPLE / NO APLICA + observación |
| Visitas gerenciales a obra (R-01 PO-05 Rev. 1) | `/auditorias/visitas` | 9 puntos | SI / NO / N/A + comentario |

- **Datos:** migración `0041`. Los ítems están en `audit_items`; el contenido de una auditoría no se edita.
- **Cierre:** quien realizó + firma dibujada, al cargar. Después solo se anula con motivo (nunca se borra).
- **Permisos:** cargan y anulan Gerente y Resp. de SyH (reunión 20/11: el Supervisor es el observado, no el observador). Ellos ven todo; el Supervisor ve solo las hechas sobre su frente.
- **⚠ Polaridad invertida:** en Visitas, el punto 1 (superposición de tareas) tiene SI = problema. Las respuestas se guardan crudas; ojo con cualquier conteo.
- **No incluye:** `Inspecciones de seguridad` (sigue como placeholder, espera los checklists reales).

- Reunión 29/12: el Capacitador (técnico de SyH) ve y carga las de frentes de trabajo, sin anular (0048). Inspecciones de seguridad
  salió de este menú: está dentro de Equipos, todavía en construcción.
