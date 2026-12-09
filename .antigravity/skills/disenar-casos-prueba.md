---
name: disenar-casos-prueba
description: >-
  Usar esta skill cuando el usuario entregue una Historia de Usuario (HU) o
  criterios de aceptación y solicite diseñar casos de prueba, matrices de
  escenarios o archivos Gherkin listos para automatizar en el marco bancario.
---

# Skill: Diseño de Casos de Prueba Bancarios desde Historias de Usuario

Esta skill guía al agente para transformar cualquier **Historia de Usuario (HU)** y sus criterios de aceptación en un paquete completo de diseño de pruebas alineado con las reglas de [ANTIGRAVITY.md](../../ANTIGRAVITY.md).

## Reglas Previas Obligatorias

Antes de generar cualquier salida, verificar y cumplir estrictamente:
1. **Cero PII y cero secretos:** Todos los usuarios, documentos, CBU/CVU/IBAN, tarjetas, montos, tokens o contraseñas deben ser **100% sintéticos o mockeados**. No incluir datos personales reales ni credenciales en ejemplos, tablas o escenarios Gherkin.
2. **Alineación con automatización POM + JSON:** Redactar pasos y escenarios Gherkin de forma declarativa (orientada a acciones de negocio, nunca con selectores CSS/XPath) y referenciar conjuntos de datos externalizables en JSON.
3. **Estructura estándar:** Cuando se detallen casos de prueba en Markdown, respetar los siete campos obligatorios definidos en `ANTIGRAVITY.md` (`ID`, `Título`, `Precondiciones`, `Datos de Entrada`, `Pasos`, `Resultado Esperado`, `Prioridad`).

---

## Flujo de Trabajo Paso a Paso

### Paso 1: Análisis de la Historia de Usuario
Extraer de la HU:
- **Actor / Rol** y permisos requeridos.
- **Reglas de negocio** explícitas e implícitas (límites monetarios, estados válidos, horarios, comisiones, validaciones).
- **Variables de entrada** (campos numéricos, textos, fechas, selectores, identificadores).
- **Integraciones o dependencias** (servicios a mockear, precondiciones de cuenta/saldo).

Si la HU tiene ambigüedades críticas de negocio (por ejemplo, límites máximos o códigos de error no especificados), documentarlas explícitamente como **Supuestos** antes de la matriz.

---

### Paso 2: Matriz de Escenarios (Partición de Equivalencia y Valores Límite)

Aplicar sistemáticamente ambas técnicas de caja negra sobre cada variable y regla de la HU:

1. **Partición de Equivalencia (PE):**
   - Identificar **clases válidas** (deben ser aceptadas) y **clases inválidas** (deben ser rechazadas con manejo controlado).
   - Cubrir tipos de dato, formatos, estados de cuenta/operación y combinaciones relevantes.
2. **Valores Límite (VL):**
   - Evaluar los extremos exactos de cada rango: `mín - 1`, `mín`, `mín + 1`, `máx - 1`, `máx`, `máx + 1`.
   - Incluir límites bancarios clásicos según aplique: `0`, negativos, decimales/centavos (ej. `0.01`, exceso de decimales), longitudes mínimas/máximas, campos vacíos/nulos y tope diario/mensual.

Presentar la matriz en una tabla Markdown con las siguientes columnas:

```markdown
| ID Escenario | Técnica | Variable / Regla | Partición / Valor Límite | Datos Sintéticos | Categoría | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ESC-001 | PE (Válida) | ... | ... | ... | Positivo | ... |
| ESC-002 | VL (Mín - 1) | ... | ... | ... | Negativo | ... |
```

---

### Paso 3: Casos de Prueba (Positivos, Negativos y de Borde / Seguridad)

Generar los casos cubriendo obligatoriamente estas tres categorías:

1. **Casos Positivos:**
   - Flujo principal exitoso (*happy path*) y variantes válidas de negocio.
2. **Casos Negativos:**
   - Datos fuera de rango o formato inválido, saldo insuficiente, estados inválidos de cuenta/operación, duplicidad o violación de reglas de negocio.
3. **Casos de Borde y Seguridad / Permisos:**
   - **Control de acceso y autorización (RBAC / IDOR):** Usuario sin rol habilitado, intento de operar sobre cuenta/recurso de otro usuario sintético, escalamiento de privilegios.
   - **Sesión y autenticación:** Token expirado/inválido/ausente (mockeado), reautenticación o segundo factor vencido/fallido.
   - **Límites operativos y resiliencia:** Concurrencia/doble envío, montos en frontera exacta, caracteres especiales/inyección en inputs, mensajes de error sin fuga de información técnica ni PII.

Documentar cada caso usando la estructura estándar de `ANTIGRAVITY.md`:

```markdown
### [ID]: [Título]
- **ID:** TC-MODULO-001
- **Título:** ...
- **Precondiciones:** ...
- **Datos de Entrada:** Referencia a JSON sintético (`data/...json`) o valores mockeados.
- **Pasos:**
  1. ...
  2. ...
- **Resultado Esperado:** ...
- **Prioridad:** Crítica | Alta | Media | Baja
```

---

### Paso 4: Escenarios en Gherkin Listos para Automatizar

Traducir la cobertura diseñada a formato Gherkin estándar en español (`# language: es`), listo para integrarse con steps reutilizables (POM + datos JSON):

1. Usar etiquetas (`@positivo`, `@negativo`, `@borde`, `@seguridad`, `@permisos`, `@prioridad-critica`, `@TC-MODULO-001`) para permitir ejecución filtrada en CI.
2. Usar `Antecedentes` para precondiciones compartidas (entorno mockeado, usuario sintético autenticado).
3. Usar `Esquema del escenario` + `Ejemplos` cuando múltiples particiones o valores límite compartan exactamente el mismo flujo.
4. Escribir pasos **declarativos, atómicos e independientes de selectores UI**, evitando PII real o secretos en la tabla de `Ejemplos`.

Plantilla esperada:

```gherkin
# language: es
@modulo @hu-XXX
Característica: [Nombre de la funcionalidad bancaria]
  Como [rol sintético]
  Quiero [acción de negocio]
  Para [valor/objetivo de negocio]

  Antecedentes:
    Dado que el entorno de pruebas utiliza servicios mockeados sin PII real
    Y existe una cuenta sintética configurada según "data/modulo/cuentas-mock.json"

  @positivo @prioridad-critica @TC-MODULO-001
  Escenario: [Descripción del flujo exitoso]
    Dado que el usuario sintético "usr_titular_01" tiene sesión válida
    Cuando ejecuta la operación con el dataset válido "caso_exitoso_01"
    Entonces la operación se confirma con estado "APROBADA"
    Y no se exponen datos sensibles en la respuesta ni en los logs

  @negativo @valores-limite @prioridad-alta @TC-MODULO-002
  Esquema del escenario: Validación de límites y particiones inválidas
    Dado que el usuario sintético "usr_titular_01" tiene sesión válida
    Cuando ingresa el valor "<valor_entrada>" en el campo "<campo>"
    Entonces el sistema rechaza la operación con el código "<codigo_error>"

    Ejemplos:
      | campo | valor_entrada | codigo_error |
      | monto | 0.00          | ERR_MONTO_MIN |
      | monto | -100.00       | ERR_MONTO_NEG |

  @borde @seguridad @permisos @prioridad-critica @TC-MODULO-003
  Escenario: Denegar acceso a cuenta de tercero (control de permisos)
    Dado que el usuario sintético "usr_titular_01" tiene sesión válida
    Cuando intenta operar sobre la cuenta sintética ajena "cta_tercero_99"
    Entonces el sistema deniega la operación por falta de permisos
    Y registra el rechazo sin exponer información de la cuenta ajena
```

---

## Lista de Verificación Final (Auto-chequeo)

Antes de entregar la respuesta al usuario, confirmar que se incluyeron:
- [ ] **Matriz de escenarios** con Partición de Equivalencia y Valores Límite explícitos.
- [ ] **Casos positivos, negativos y de borde (seguridad/permisos)** con los 7 campos de `ANTIGRAVITY.md`.
- [ ] **Escenarios Gherkin** en español (`Dado`/`Cuando`/`Entonces`), con etiquetas y listos para automatizar.
- [ ] **Cero PII, cero contraseñas/tokens reales** y datos 100% sintéticos o mockeados.
