# ANTIGRAVITY.md — Reglas de Arquitectura y Calidad (QA Banking Framework)

Este documento define las reglas **obligatorias** de diseño, seguridad y documentación para todo el código, los datos de prueba y los artefactos generados en este repositorio de automatización bancaria.

---

## 1. Seguridad, Privacidad y Cero Exposición de PII y Secretos

En entornos bancarios, la protección de datos es crítica y no admite excepciones:

- **Cero PII real:** Queda terminantemente prohibido incluir datos personales reales (nombres, DNI/CUIL/pasaportes, domicilios, teléfonos, correos electrónicos, CBU/CVU/IBAN, números de cuenta o tarjeta/PAN, CVV) en el código fuente, fixtures, datasets o documentación.
- **Cero credenciales o secretos:** Nunca hardcodear contraseñas, PINs, claves privadas, API keys, secretos de firma ni tokens (JWT, OAuth, cookies de sesión) en scripts, archivos JSON, comentarios o logs.
- **Datos 100% sintéticos o mockeados:** Toda entidad, usuario, cuenta, transacción y respuesta de servicio utilizada en pruebas debe generarse con datos sintéticos o mocks explícitos y trazables como datos ficticios.
- **Logs y reportes sanitizados:** No imprimir tokens, cabeceras `Authorization`, cuerpos con credenciales ni datos sensibles completos en consola, logs de ejecución, capturas de pantalla o reportes. Ante cualquier campo sensible en trazas de diagnóstico, se debe enmascarar u omitir.
- **Inyección segura en ejecución:** Cualquier credencial necesaria para entornos de prueba debe obtenerse únicamente por variables de entorno o gestores de secretos del pipeline, nunca versionada en Git.

---

## 2. Arquitectura Web Obligatoria: Page Object Model (POM) y Datos en JSON

Toda automatización de interfaz web debe respetar estrictamente la separación de responsabilidades:

### 2.1. Page Object Model (POM)
- **Encapsulamiento en Page Objects:** Cada pantalla o módulo funcional debe implementarse como una clase Page Object que concentre sus selectores/locators y sus métodos de interacción orientados al negocio (ej. `iniciarSesion`, `confirmarTransferencia`).
- **Prohibido usar selectores en los tests:** Los archivos de prueba (`spec` / `test`) no pueden contener selectores CSS, XPath, `data-testid` ni llamadas directas a locators del driver/framework; deben interactuar exclusivamente a través de los Page Objects.
- **Tests enfocados en flujo y aserciones:** Las pruebas deben limitarse a orquestar acciones de los Page Objects, consumir los datos externos y ejecutar las aserciones correspondientes. Los Page Objects deben exponer estado o métodos de consulta sin acoplar aserciones específicas de un escenario.

### 2.2. Separación de Datos en JSON
- **Datos externalizados en `.json`:** Todos los datos de prueba (usuarios sintéticos, cuentas mockeadas, montos, escenarios válidos/inválidos, catálogos de error o textos parametrizados) deben almacenarse en archivos JSON dedicados.
- **Cero datos hardcodeados en lógica:** No incrustar datasets ni payloads extensos dentro de Page Objects o archivos de test. Los specs deben importar o cargar sus insumos desde los archivos `.json` correspondientes para facilitar el mantenimiento y la ejecución *data-driven*.

---

## 3. Estructura Estándar para Casos de Prueba en Markdown

Todo caso de prueba documentado en archivos `.md` debe seguir obligatoriamente la siguiente estructura y respetar estos siete campos:

1. **ID:** Identificador único y trazable (ej. `TC-TRANSF-001`).
2. **Título:** Descripción breve y clara del objetivo de la validación.
3. **Precondiciones:** Estado previo requerido del sistema, entorno, mocks o usuario sintético.
4. **Datos de Entrada:** Parámetros o referencia al archivo `.json` con datos sintéticos/mockeados utilizados.
5. **Pasos:** Secuencia numerada, atómica y reproducible de acciones del usuario o sistema.
6. **Resultado Esperado:** Comportamiento verificable en UI, API, estado o mensajes del sistema.
7. **Prioridad:** Nivel de criticidad bancaria (`Crítica`, `Alta`, `Media`, `Baja`).

### Plantilla Base

```markdown
## [ID]: [Título del Caso de Prueba]

- **ID:** TC-MODULO-001
- **Título:** Verificación de [funcionalidad / regla de negocio]
- **Precondiciones:**
  - Usuario sintético autenticado / estado inicial requerido.
  - Servicios o mocks configurados sin PII real.
- **Datos de Entrada:**
  - Referencia: `data/modulo/escenario.json` (solo datos sintéticos/mockeados).
  - Campos clave: `{ ... }`
- **Pasos:**
  1. Navegar a la pantalla correspondiente.
  2. Completar los campos con los datos de entrada.
  3. Ejecutar la acción principal.
- **Resultado Esperado:**
  - El sistema responde según la regla de negocio esperada y sin exponer información sensible.
- **Prioridad:** Crítica | Alta | Media | Baja
```
