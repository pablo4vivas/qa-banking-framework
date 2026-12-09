# Plan de Pruebas y Matriz de Casos — HU-101: Transferencias Inmediatas entre Cuentas

> **Documento alineado con:** [ANTIGRAVITY.md](../ANTIGRAVITY.md) y la skill [disenar-casos-prueba.md](../.antigravity/skills/disenar-casos-prueba.md).  
> **Política de datos:** Todos los identificadores, CBU, alias, saldos, usuarios y tokens incluidos en este documento son **100% sintéticos o mockeados**. No se utiliza PII real ni credenciales productivas.

---

## 1. Plan de Pruebas (HU-101)

### 1.1. Objetivo
Validar integralmente la funcionalidad de **Transferencias Inmediatas en Pesos (ARS)** entre cuentas vía CBU/Alias, asegurando el cumplimiento de límites operativos, cálculo impositivo (0,6%), restricciones por estado de cuenta, autenticación reforzada por Token OTP, idempotencia de transacciones y controles de seguridad/permisos.

### 1.2. Alcance
- **En alcance:**
  - Validación de montos mínimos, máximos por operación y tope diario acumulado.
  - Cálculo de impuesto del `0,6%` sobre el monto transferido y validación de saldo disponible (`monto + impuesto`).
  - Restricciones de emisión y recepción para cuentas activas, bloqueadas o embargadas.
  - Requerimiento de segundo factor (Token OTP mockeado) para montos estrictamente mayores a `$200.000,00`.
  - Idempotencia ante reintentos con igual `transaction_id` dentro de una ventana menor a `5 segundos`.
  - Controles de autorización (RBAC/IDOR), integridad de sesión y sanitización de logs/errores.
- **Fuera de alcance:**
  - Transferencias en moneda extranjera (USD/otras) o programadas/diferidas.
  - Integración con cámaras compensadoras reales o sistemas externos productivos (todo servicio se ejecuta contra mocks).

### 1.3. Estrategia de Automatización y Datos (POM + JSON)
- **Web / UI (POM obligatorio):** Los flujos web se implementarán mediante Page Objects dedicados (por ejemplo `TransferenciaPage`, `ConfirmacionOtpModal`, `ComprobantePage`), prohibiendo selectores CSS/XPath dentro de los archivos de test o steps Gherkin.
- **Datos externalizados en JSON:** Todo dataset sintético se gestionará fuera del código de prueba en archivos JSON dedicados:
  - `data/transferencias/hu101-cuentas-mock.json` (cuentas sintéticas activas, bloqueadas, embargadas y de terceros).
  - `data/transferencias/hu101-escenarios.json` (montos límite, respuestas OTP mockeadas, payloads idempotentes).
- **Seguridad en logs y reportes:** Cualquier traza o evidencia debe enmascarar identificadores sensibles y nunca registrar códigos OTP, tokens de sesión ni credenciales.

### 1.4. Criterios de Entrada y Salida
- **Entrada:** Ambiente de pruebas con servicios bancarios mockeados disponibles, datasets JSON sintéticos cargados y especificación de códigos de error (`ERR-SALDO-01`, `ERR-CTA-02`) confirmada.
- **Salida:** 100% de los casos de prioridad `Crítica` y `Alta` ejecutados y aprobados; cero defectos abiertos en cálculo de saldo/impuesto, idempotencia, control de permisos o exposición de PII/tokens.

---

## 2. Análisis de la Historia de Usuario (HU-101)

- **Actor / Rol:** Cliente del banco autenticado con cuenta origen en estado `ACTIVA` y permisos de emisión de transferencias.
- **Reglas de negocio identificadas:**
  1. **Moneda:** Pesos (`ARS`).
  2. **Límites por operación:** Mínimo `$100,00` | Máximo `$500.000,00`.
  3. **Límite diario acumulado:** `$1.000.000,00` por cuenta origen en la jornada.
  4. **Impuesto y saldo:** `total_a_debitar = monto + (monto * 0,006)`. Si `saldo_disponible < total_a_debitar`, rechazar con `ERR-SALDO-01`.
  5. **Estado de cuentas:** Si la cuenta origen o la cuenta destino está `BLOQUEADA` o `EMBARGADA`, rechazar con `ERR-CTA-02`.
  6. **Segundo factor (Token OTP):** Obligatorio cuando `monto > $200.000,00`. No requerido cuando `monto <= $200.000,00`.
  7. **Idempotencia:** Reintentos con el mismo `transaction_id` en `< 5 segundos` no deben duplicar el débito.
- **Variables de entrada:** `cuenta_origen`, `destino_cbu_alias`, `monto`, `otp_token` (condicional), `transaction_id`, `timestamp`.
- **Supuestos documentados (ambigüedades de la HU):**
  - *Precisión monetaria:* Se asume escala de 2 decimales (centavos) y redondeo estándar bancario (half-even / 2 decimales) para el cálculo del 0,6%.
  - *Base del límite diario:* Se asume que el límite diario acumulado de `$1.000.000,00` computa el capital neto transferido (sin incluir el 0,6% de impuesto).
  - *Códigos de error no explicitados en la HU:* Para montos fuera de rango, exceso de límite diario, OTP inválido/ausente o CBU/Alias inválido se utilizan códigos parametrizables en JSON (`ERR-MTO-01`, `ERR-LIM-01`, `ERR-OTP-01`, `ERR-DEST-01`, `ERR-AUTH-01`).
  - *Comportamiento idempotente (< 5 s):* Ante un reenvío idéntico dentro de los 5 segundos, el sistema retorna el resultado original de la operación (o confirmación idempotente) asegurando un único débito en el saldo.

---

## 3. Matriz de Escenarios (Partición de Equivalencia y Valores Límite)

| ID Escenario | Técnica | Variable / Regla | Partición / Valor Límite | Datos Sintéticos | Categoría | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ESC-001 | VL (Mín - 1) | Monto por operación | `< $100,00` (`$99,99`) | `monto: 99.99`, `saldo: 50000.00` | Negativo | Rechazo por monto inferior al mínimo (`ERR-MTO-01`), sin débito |
| ESC-002 | VL (Mín) | Monto por operación | `= $100,00` | `monto: 100.00`, `imp: 0.60`, `saldo: 100.60` | Positivo | Transferencia aprobada sin OTP; débito total `$100,60`; saldo final `$0,00` |
| ESC-003 | VL (Mín + 1) | Monto por operación | `= $100,01` | `monto: 100.01`, `imp: 0.60`, `saldo: 500.00` | Positivo | Transferencia aprobada sin OTP; débito total `$100,61` |
| ESC-004 | VL (Umbral OTP) | Requisito Token OTP | `= $200.000,00` (sin OTP) | `monto: 200000.00`, `imp: 1200.00`, `saldo: 250000.00`, `otp: null` | Positivo | Transferencia aprobada **sin** requerir Token OTP |
| ESC-005 | VL (Umbral OTP + 1) | Requisito Token OTP | `= $200.000,01` (requiere OTP) | `monto: 200000.01`, `saldo: 250000.00`, `otp: "otp_mock_valido"` | Positivo | Solicita y valida Token OTP mockeado; transferencia aprobada |
| ESC-006 | VL (Máx - 1) | Monto por operación | `= $499.999,99` | `monto: 499999.99`, `saldo: 600000.00`, `otp: "otp_mock_valido"` | Positivo | Transferencia aprobada con OTP válido |
| ESC-007 | VL (Máx) | Monto por operación | `= $500.000,00` | `monto: 500000.00`, `imp: 3000.00`, `saldo: 503000.00`, `otp: "otp_mock_valido"` | Positivo | Transferencia aprobada con OTP; débito total `$503.000,00` |
| ESC-008 | VL (Máx + 1) | Monto por operación | `> $500.000,00` (`$500.000,01`) | `monto: 500000.01`, `saldo: 600000.00`, `otp: "otp_mock_valido"` | Negativo | Rechazo por superar máximo por operación (`ERR-MTO-01`) |
| ESC-009 | PE (Inválida) | Monto por operación | Cero, negativo, >2 decimales o vacío | `monto: 0.00` / `-100.00` / `150.123` / `""` | Negativo | Rechazo de validación de entrada antes de debitar |
| ESC-010 | VL (Límite diario) | Acumulado diario | Acumulado + monto `= $1.000.000,00` | `acumulado_dia: 600000.00`, `monto: 400000.00`, `otp: "otp_mock_valido"` | Positivo | Transferencia aprobada; acumulado diario actualizado a `$1.000.000,00` |
| ESC-011 | VL (Límite diario + 1) | Acumulado diario | Acumulado + monto `= $1.000.000,01` | `acumulado_dia: 600000.01`, `monto: 400000.00`, `otp: "otp_mock_valido"` | Negativo | Rechazo por superar tope diario acumulado (`ERR-LIM-01`) |
| ESC-012 | VL (Saldo - $0,01) | Saldo + impuesto 0,6% | Cubre monto pero no impuesto completo | `monto: 100.00`, `imp: 0.60`, `saldo: 100.59` | Negativo | Rechazo con código `ERR-SALDO-01`; saldo permanece en `$100,59` |
| ESC-013 | VL (Saldo exacto) | Saldo + impuesto 0,6% | `saldo == monto + 0,6%` | `monto: 10000.00`, `imp: 60.00`, `saldo: 10060.00` | Positivo | Transferencia aprobada; saldo final `$0,00` |
| ESC-014 | PE (Inválida) | Estado cuenta origen | `BLOQUEADA` | `origen: cta_bloq_01`, `destino: cta_act_02`, `monto: 1000.00` | Negativo | Rechazo con código `ERR-CTA-02` |
| ESC-015 | PE (Inválida) | Estado cuenta origen | `EMBARGADA` | `origen: cta_emb_01`, `destino: cta_act_02`, `monto: 1000.00` | Negativo | Rechazo con código `ERR-CTA-02` |
| ESC-016 | PE (Inválida) | Estado cuenta destino | `BLOQUEADA` o `EMBARGADA` | `origen: cta_act_01`, `destino: cta_bloq_02` / `cta_emb_02` | Negativo | Rechazo con código `ERR-CTA-02`; sin débito en origen |
| ESC-017 | PE (Válida) | Identificador destino | CBU sintético (22 dígitos) y Alias válido | `cbu: "9990000000000000000002"` / `alias: "alias.mock.destino.01"` | Positivo | Destino resuelto y transferencia aprobada |
| ESC-018 | PE (Inválida) | Identificador destino | CBU longitud 21/23 o formato inválido / inexistente | `cbu: "999000000000000000000"` / `alias: "no.existe.mock"` | Negativo | Rechazo controlado por destino inválido/inexistente (`ERR-DEST-01`) |
| ESC-019 | PE (Inválida) | Validación Token OTP | Monto `> $200.000` sin OTP o OTP inválido/expirado | `monto: 250000.00`, `otp: "otp_mock_invalido"` / `null` | Negativo | Rechazo por segundo factor inválido (`ERR-OTP-01`); sin débito |
| ESC-020 | VL (Tiempo < 5s) | Idempotencia | Mismo `transaction_id` reenviado a los `4,9 s` | `tx_id: "tx-mock-uuid-001"`, `delta_t: 4.9s`, `monto: 10000.00` | Borde | No duplica el débito; responde de forma idempotente manteniendo un único movimiento |
| ESC-021 | VL (Tiempo >= 5s) | Idempotencia / Reenvío | Mismo `transaction_id` tras ventana de `5,0 s` | `tx_id: "tx-mock-uuid-001"`, `delta_t: 5.1s`, `monto: 10000.00` | Borde | Validación de comportamiento tras ventana (sin corrupción de saldo ni duplicación inesperada) |
| ESC-022 | Seguridad / Permisos | Autorización (IDOR/RBAC) | Usuario intenta debitar cuenta origen ajena | `usuario: "usr_titular_01"`, `origen: "cta_tercero_99"` | Borde / Seguridad | Acceso denegado (`403` / `ERR-AUTH-01`); sin exponer saldo ni datos del tercero |

---

## 4. Casos de Prueba Detallados

### 4.1. Casos Positivos

#### TC-TRANSF-001: Transferencia exitosa en monto mínimo ($100,00) con saldo exacto (monto + 0,6%)
- **ID:** TC-TRANSF-001
- **Título:** Transferencia exitosa en monto mínimo ($100,00) cubriendo exactamente capital e impuesto del 0,6%
- **Precondiciones:**
  - Entorno con mocks activos y cero PII real.
  - Usuario sintético `usr_titular_01` autenticado con sesión válida.
  - Cuenta origen `cta_act_01` en estado `ACTIVA` con saldo disponible `$100,60` y acumulado diario `$0,00`.
  - Cuenta destino `cta_act_02` en estado `ACTIVA`.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-cuentas-mock.json` y `data/transferencias/hu101-escenarios.json` (`escenario: "tc_001_minimo_exacto"`).
  - `{ "origen": "cta_act_01", "destino_cbu": "9990000000000000000002", "monto": 100.00, "transaction_id": "tx-mock-001" }`
- **Pasos:**
  1. Acceder a la pantalla de Transferencias Inmediatas a través del Page Object correspondiente.
  2. Ingresar el CBU sintético destino y el monto `$100,00`.
  3. Confirmar la operación sin ingresar Token OTP (no requerido para `<= $200.000,00`).
  4. Verificar la respuesta del servicio mockeado y el comprobante generado.
- **Resultado Esperado:**
  - La transferencia se aprueba al instante.
  - Se debita `$100,60` (`$100,00` de capital + `$0,60` de impuesto 0,6%) de `cta_act_01`, quedando el saldo en `$0,00`.
  - Se acredita `$100,00` en `cta_act_02`.
- **Prioridad:** Crítica

#### TC-TRANSF-002: Transferencia exitosa en límite de exención OTP ($200.000,00) por Alias
- **ID:** TC-TRANSF-002
- **Título:** Transferencia exitosa por Alias de $200.000,00 sin solicitud de Token OTP
- **Precondiciones:**
  - Usuario sintético `usr_titular_01` autenticado.
  - Cuenta origen `cta_act_01` activa con saldo `$250.000,00` y acumulado diario `$0,00`.
  - Cuenta destino `cta_act_02` activa con alias `alias.mock.destino.01`.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_002_limite_sin_otp"`).
  - `{ "origen": "cta_act_01", "destino_alias": "alias.mock.destino.01", "monto": 200000.00, "transaction_id": "tx-mock-002" }`
- **Pasos:**
  1. Navegar a Transferencias Inmediatas.
  2. Seleccionar transferencia por Alias e ingresar `alias.mock.destino.01`.
  3. Ingresar monto `$200.000,00` y confirmar la operación.
- **Resultado Esperado:**
  - El sistema **no** solicita Token OTP (la regla exige OTP únicamente cuando es `> $200.000,00`).
  - La transferencia se confirma con débito total de `$201.200,00` (`$200.000,00 + $1.200,00` de impuesto) y saldo final `$48.800,00`.
- **Prioridad:** Alta

#### TC-TRANSF-003: Transferencia exitosa mayor a $200.000 hasta monto máximo ($500.000,00) con Token OTP válido
- **ID:** TC-TRANSF-003
- **Título:** Transferencia exitosa por monto máximo de $500.000,00 validando Token OTP sintético
- **Precondiciones:**
  - Usuario sintético `usr_titular_01` autenticado con segundo factor habilitado en mock.
  - Cuenta origen `cta_act_01` activa con saldo `$550.000,00` y acumulado diario `$0,00`.
  - Cuenta destino `cta_act_02` activa.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_003_maximo_con_otp"`).
  - `{ "origen": "cta_act_01", "destino_cbu": "9990000000000000000002", "monto": 500000.00, "otp_ref": "otp_mock_valido", "transaction_id": "tx-mock-003" }`
- **Pasos:**
  1. Iniciar una transferencia por `$500.000,00` hacia el CBU sintético de `cta_act_02`.
  2. Verificar que el sistema solicita validación de Token OTP al superar `$200.000,00`.
  3. Ingresar el código OTP mockeado válido desde la referencia de test y confirmar.
- **Resultado Esperado:**
  - La transferencia se aprueba tras validar el OTP.
  - Se debita `$503.000,00` (`$500.000,00 + $3.000,00` de impuesto) y el acumulado diario queda en `$500.000,00`.
  - Ni el OTP ni datos sensibles quedan expuestos en logs o comprobante.
- **Prioridad:** Crítica

#### TC-TRANSF-004: Transferencia exitosa alcanzando exactamente el límite diario acumulado ($1.000.000,00)
- **ID:** TC-TRANSF-004
- **Título:** Aprobación de transferencia que completa exactamente el límite diario acumulado de $1.000.000,00
- **Precondiciones:**
  - Cuenta origen `cta_act_01` activa con acumulado diario previo de `$600.000,00` y saldo disponible `$450.000,00`.
  - Cuenta destino `cta_act_02` activa.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_004_tope_diario_exacto"`).
  - `{ "origen": "cta_act_01", "destino_cbu": "9990000000000000000002", "monto": 400000.00, "otp_ref": "otp_mock_valido", "transaction_id": "tx-mock-004" }`
- **Pasos:**
  1. Ejecutar transferencia por `$400.000,00` desde `cta_act_01`.
  2. Completar la validación con Token OTP mockeado válido.
- **Resultado Esperado:**
  - Operación aprobada (`$400.000,00 + $2.400,00 = $402.400,00` debitados).
  - El acumulado diario de `cta_act_01` queda exactamente en `$1.000.000,00`.
- **Prioridad:** Alta

---

### 4.2. Casos Negativos

#### TC-TRANSF-005: Rechazo por saldo insuficiente considerando el impuesto del 0,6% (ERR-SALDO-01)
- **ID:** TC-TRANSF-005
- **Título:** Rechazo con ERR-SALDO-01 cuando el saldo cubre el monto pero no alcanza para el impuesto del 0,6%
- **Precondiciones:**
  - Cuenta origen `cta_act_01` activa con saldo disponible `$100,59` (cubre `$100,00`, pero falta `$0,01` para cubrir `$100,60`).
  - Cuenta destino `cta_act_02` activa.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_005_saldo_insuficiente_impuesto"`).
  - `{ "origen": "cta_act_01", "destino_cbu": "9990000000000000000002", "monto": 100.00, "transaction_id": "tx-mock-005" }`
- **Pasos:**
  1. Ingresar destino `cta_act_02` y monto `$100,00`.
  2. Confirmar la transferencia.
- **Resultado Esperado:**
  - El sistema rechaza la operación retornando el código `ERR-SALDO-01`.
  - No se realiza ningún débito ni crédito; el saldo de `cta_act_01` permanece en `$100,59`.
- **Prioridad:** Crítica

#### TC-TRANSF-006: Rechazo por monto fuera de rango (inferior a $100 y superior a $500.000)
- **ID:** TC-TRANSF-006
- **Título:** Rechazo de transferencias con monto $99,99 (bajo mínimo) y $500.000,01 (sobre máximo)
- **Precondiciones:**
  - Cuenta origen `cta_act_01` activa con saldo disponible `$600.000,00` y acumulado diario `$0,00`.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_006_montos_fuera_rango"`).
  - Valores de prueba: `99.99`, `0.00`, `-100.00`, `500000.01`.
- **Pasos:**
  1. Intentar registrar transferencia con cada monto fuera de rango.
  2. Observar la validación en UI/API y verificar el saldo posterior.
- **Resultado Esperado:**
  - Todas las variantes son rechazadas de forma controlada antes de afectar el saldo.
  - El saldo de `cta_act_01` permanece intacto en `$600.000,00`.
- **Prioridad:** Alta

#### TC-TRANSF-007: Rechazo por exceder el límite diario acumulado ($1.000.000,00)
- **ID:** TC-TRANSF-007
- **Título:** Rechazo cuando la suma del acumulado diario previo y la nueva operación supera $1.000.000,00
- **Precondiciones:**
  - Cuenta origen `cta_act_01` activa con acumulado diario previo de `$600.000,01` y saldo disponible `$500.000,00`.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_007_exceso_limite_diario"`).
  - `{ "origen": "cta_act_01", "destino_cbu": "9990000000000000000002", "monto": 400000.00, "otp_ref": "otp_mock_valido", "transaction_id": "tx-mock-007" }`
- **Pasos:**
  1. Iniciar transferencia por `$400.000,00` (total diario proyectado `$1.000.000,01`).
  2. Enviar confirmación con Token OTP válido.
- **Resultado Esperado:**
  - El sistema rechaza la operación por exceder el límite diario acumulado (`ERR-LIM-01`).
  - El acumulado diario permanece en `$600.000,01` y no se realizan débitos.
- **Prioridad:** Alta

#### TC-TRANSF-008: Rechazo por cuenta origen o destino bloqueada o embargada (ERR-CTA-02)
- **ID:** TC-TRANSF-008
- **Título:** Bloqueo de emisión y recepción de transferencias cuando origen o destino están bloqueadas o embargadas
- **Precondiciones:**
  - Cuentas sintéticas configuradas en `data/transferencias/hu101-cuentas-mock.json`:
    - `cta_bloq_01` (`BLOQUEADA`), `cta_emb_01` (`EMBARGADA`), `cta_act_01` (`ACTIVA`, saldo `$50.000,00`),
    - `cta_bloq_02` (`BLOQUEADA`), `cta_emb_02` (`EMBARGADA`), `cta_act_02` (`ACTIVA`).
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_008_cuentas_restringidas"`).
  - Combinaciones: (`cta_bloq_01 -> cta_act_02`), (`cta_emb_01 -> cta_act_02`), (`cta_act_01 -> cta_bloq_02`), (`cta_act_01 -> cta_emb_02`) con `monto: 1000.00`.
- **Pasos:**
  1. Ejecutar una transferencia de `$1.000,00` para cada combinación restringida.
  2. Verificar código de respuesta y saldos de origen y destino.
- **Resultado Esperado:**
  - Las cuatro combinaciones son rechazadas con código `ERR-CTA-02`.
  - Ninguna cuenta sufre débitos ni créditos y no se filtran detalles internos del embargo/bloqueo en el mensaje al usuario.
- **Prioridad:** Crítica

#### TC-TRANSF-009: Rechazo por Token OTP faltante, inválido o expirado en monto > $200.000
- **ID:** TC-TRANSF-009
- **Título:** Rechazo de transferencia de $200.000,01 (y $250.000,00) ante OTP inválido, expirado o ausente
- **Precondiciones:**
  - Cuenta origen `cta_act_01` activa con saldo `$300.000,00`.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_009_otp_invalido"`).
  - Variantes: `otp_ref: null`, `otp_ref: "otp_mock_invalido"`, `otp_ref: "otp_mock_expirado"` con `monto: 200000.01`.
- **Pasos:**
  1. Iniciar transferencia por `$200.000,01` hacia `cta_act_02`.
  2. Enviar la operación sin OTP, con OTP inválido y con OTP expirado.
- **Resultado Esperado:**
  - El sistema exige segundo factor al superar `$200.000,00` y rechaza las tres variantes (`ERR-OTP-01`).
  - No se efectúa débito en `cta_act_01` ni crédito en `cta_act_02`.
- **Prioridad:** Crítica

---

### 4.3. Casos de Borde, Idempotencia, Seguridad y Permisos

#### TC-TRANSF-010: Idempotencia ante reenvío de igual ID de transacción en menos de 5 segundos
- **ID:** TC-TRANSF-010
- **Título:** Garantía de débito único al enviar dos veces el mismo transaction_id en menos de 5 segundos
- **Precondiciones:**
  - Cuenta origen `cta_act_01` activa con saldo `$50.000,00`.
  - Cuenta destino `cta_act_02` activa con saldo `$0,00`.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_010_idempotencia_menor_5s"`).
  - `{ "origen": "cta_act_01", "destino_cbu": "9990000000000000000002", "monto": 10000.00, "transaction_id": "tx-mock-idem-001" }`
- **Pasos:**
  1. Enviar la primera solicitud de transferencia con `transaction_id: "tx-mock-idem-001"` en `t = 0s`.
  2. Reenviar exactamente la misma solicitud con `transaction_id: "tx-mock-idem-001"` antes de transcurridos 5 segundos (ej. `t = 2,0s` y borde `t = 4,9s`, con reloj/temporizador controlado en mock).
  3. Consultar saldos e historial de movimientos de `cta_act_01` y `cta_act_02`.
- **Resultado Esperado:**
  - Se ejecuta un **único débito** de `$10.060,00` en `cta_act_01` (saldo final `$39.940,00`) y un **único crédito** de `$10.000,00` en `cta_act_02`.
  - No se genera un segundo movimiento ni se corrompe el acumulado diario.
- **Prioridad:** Crítica

#### TC-TRANSF-011: Control de permisos e IDOR — intento de operar desde cuenta origen perteneciente a otro cliente
- **ID:** TC-TRANSF-011
- **Título:** Denegación de transferencia cuando el usuario autenticado intenta debitar una cuenta origen ajena
- **Precondiciones:**
  - Usuario sintético `usr_titular_01` autenticado con sesión válida (titular exclusivo de `cta_act_01`).
  - Cuenta sintética `cta_tercero_99` activa perteneciente a `usr_tercero_99` con saldo `$100.000,00`.
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_011_idor_cuenta_ajena"`).
  - `{ "actor": "usr_titular_01", "origen": "cta_tercero_99", "destino_cbu": "9990000000000000000002", "monto": 1000.00, "transaction_id": "tx-mock-sec-001" }`
- **Pasos:**
  1. Con la sesión de `usr_titular_01`, enviar una solicitud intentando usar `cta_tercero_99` como cuenta emisora.
  2. Inspeccionar respuesta, saldo de `cta_tercero_99` y logs sanitizados.
- **Resultado Esperado:**
  - El sistema deniega la operación por falta de permisos (`ERR-AUTH-01` / HTTP `403`).
  - El saldo de `cta_tercero_99` permanece intacto y el mensaje/log no revela saldo, titularidad ni datos de la cuenta ajena.
- **Prioridad:** Crítica

#### TC-TRANSF-012: Seguridad de sesión y no exposición de secretos — token de sesión expirado o manipulado
- **ID:** TC-TRANSF-012
- **Título:** Rechazo de transferencia con sesión expirada y verificación de logs sin PII ni tokens
- **Precondiciones:**
  - Token de sesión mockeado en estado expirado/revocado (`session_mock_expirada`).
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_012_sesion_expirada"`).
  - `{ "session_ref": "session_mock_expirada", "origen": "cta_act_01", "destino_cbu": "9990000000000000000002", "monto": 500.00 }`
- **Pasos:**
  1. Intentar confirmar una transferencia utilizando la sesión mockeada expirada.
  2. Revisar la respuesta al cliente y la salida de logs de ejecución del framework.
- **Resultado Esperado:**
  - El sistema rechaza la solicitud exigiendo reautenticación (`401` / `ERR-AUTH-01`) sin debitar fondos.
  - Los logs y reportes no imprimen cabeceras `Authorization`, tokens completos, contraseñas ni datos personales.
- **Prioridad:** Crítica

#### TC-TRANSF-013: Integridad de cálculo — intento de manipulación de impuesto o monto negativo en payload
- **ID:** TC-TRANSF-013
- **Título:** El backend recalcula el impuesto del 0,6% y rechaza montos negativos aunque se altere la petición
- **Precondiciones:**
  - Usuario sintético `usr_titular_01` autenticado con cuenta `cta_act_01` activa (saldo `$1.005,00`).
- **Datos de Entrada:**
  - Referencia: `data/transferencias/hu101-escenarios.json` (`escenario: "tc_013_integridad_payload"`).
  - Caso A: `{ "monto": 1000.00, "impuesto_cliente": 0.00 }` (saldo `$1.005,00`, insuficiente para `$1.006,00`).
  - Caso B: `{ "monto": -500.00 }`.
- **Pasos:**
  1. Enviar solicitud con impuesto alterado en `0,00` cuando el saldo es `$1.005,00` (menor a `$1.006,00`).
  2. Enviar solicitud con monto negativo `-500.00`.
- **Resultado Esperado:**
  - Caso A: El backend ignora el impuesto informado por cliente, calcula `$6,00` (`0,6%`) y rechaza con `ERR-SALDO-01`.
  - Caso B: El backend rechaza el monto negativo sin acreditar ni debitar fondos.
- **Prioridad:** Crítica

---

## 5. Escenarios en Gherkin Listos para Automatizar

```gherkin
# language: es
@transferencias @hu-101
Característica: Transferencias inmediatas en pesos entre cuentas
  Como cliente del banco con cuenta activa
  Quiero transferir dinero en pesos a otro CBU o Alias
  Para enviar fondos al instante de forma segura e idempotente

  Antecedentes:
    Dado que el entorno de pruebas opera con servicios mockeados y cero PII real
    Y las cuentas sintéticas están cargadas desde "data/transferencias/hu101-cuentas-mock.json"

  @positivo @valores-limite @prioridad-critica @TC-TRANSF-001
  Escenario: Transferencia exitosa en monto mínimo cubriendo exactamente capital más impuesto del 0,6%
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un saldo disponible de 100.60 ARS
    Cuando transfiere 100.00 ARS al CBU sintético de la cuenta activa "cta_act_02" sin Token OTP
    Entonces la transferencia se aprueba de inmediato
    Y el saldo disponible de "cta_act_01" queda en 0.00 ARS
    Y se acredita 100.00 ARS en la cuenta destino "cta_act_02"

  @positivo @valores-limite @prioridad-alta @TC-TRANSF-002
  Escenario: Transferencia por Alias en el límite de 200.000 ARS sin requerir Token OTP
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un saldo disponible de 250000.00 ARS
    Cuando transfiere 200000.00 ARS al alias sintético "alias.mock.destino.01" sin Token OTP
    Entonces el sistema no solicita validación de segundo factor
    Y la transferencia se aprueba debitando 201200.00 ARS de "cta_act_01"

  @positivo @otp @valores-limite @prioridad-critica @TC-TRANSF-003
  Escenario: Transferencia exitosa de monto máximo con Token OTP válido
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un saldo disponible de 550000.00 ARS y acumulado diario de 0.00 ARS
    Cuando inicia una transferencia de 500000.00 ARS hacia "cta_act_02"
    Y valida la operación con el Token OTP mockeado "otp_mock_valido"
    Entonces la transferencia se aprueba debitando 503000.00 ARS de "cta_act_01"
    Y ni el Token OTP ni datos sensibles quedan expuestos en los logs

  @positivo @valores-limite @prioridad-alta @TC-TRANSF-004
  Escenario: Transferencia aprobada alcanzando el límite diario acumulado exacto de 1.000.000 ARS
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un acumulado diario de 600000.00 ARS y saldo disponible de 450000.00 ARS
    Cuando transfiere 400000.00 ARS hacia "cta_act_02" con el Token OTP mockeado "otp_mock_valido"
    Entonces la transferencia se aprueba
    Y el acumulado diario de "cta_act_01" se actualiza a 1000000.00 ARS

  @negativo @valores-limite @saldo @prioridad-critica @TC-TRANSF-005
  Escenario: Rechazo por saldo insuficiente al considerar el impuesto del 0,6%
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un saldo disponible de 100.59 ARS
    Cuando intenta transferir 100.00 ARS hacia la cuenta activa "cta_act_02"
    Entonces el sistema rechaza la operación con el código "ERR-SALDO-01"
    Y el saldo disponible de "cta_act_01" permanece en 100.59 ARS

  @negativo @valores-limite @particion-equivalencia @prioridad-alta @TC-TRANSF-006
  Esquema del escenario: Rechazo de montos fuera de los límites permitidos por operación
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un saldo disponible de 600000.00 ARS
    Cuando intenta transferir <monto> ARS hacia "cta_act_02"
    Entonces el sistema rechaza la transferencia por monto inválido
    Y el saldo disponible de "cta_act_01" permanece en 600000.00 ARS

    Ejemplos:
      | monto     |
      | 99.99     |
      | 0.00      |
      | -100.00   |
      | 500000.01 |

  @negativo @valores-limite @limite-diario @prioridad-alta @TC-TRANSF-007
  Escenario: Rechazo al superar el límite diario acumulado de 1.000.000 ARS
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un acumulado diario de 600000.01 ARS y saldo disponible de 500000.00 ARS
    Cuando intenta transferir 400000.00 ARS hacia "cta_act_02" con el Token OTP mockeado "otp_mock_valido"
    Entonces el sistema rechaza la operación por superar el límite diario acumulado
    Y el saldo disponible de "cta_act_01" permanece intacto

  @negativo @particion-equivalencia @estado-cuenta @prioridad-critica @TC-TRANSF-008
  Esquema del escenario: Rechazo cuando la cuenta origen o destino está bloqueada o embargada
    Dado que el usuario sintético "usr_titular_01" posee sesión válida
    Cuando intenta transferir 1000.00 ARS desde "<cuenta_origen>" hacia "<cuenta_destino>"
    Entonces el sistema rechaza la operación con el código "ERR-CTA-02"
    Y no se ejecutan débitos ni créditos en ninguna cuenta

    Ejemplos:
      | cuenta_origen | cuenta_destino |
      | cta_bloq_01   | cta_act_02     |
      | cta_emb_01    | cta_act_02     |
      | cta_act_01    | cta_bloq_02    |
      | cta_act_01    | cta_emb_02     |

  @negativo @otp @seguridad @prioridad-critica @TC-TRANSF-009
  Esquema del escenario: Rechazo de transferencia mayor a 200.000 ARS sin Token OTP válido
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un saldo disponible de 300000.00 ARS
    Cuando intenta transferir 200000.01 ARS hacia "cta_act_02" usando el estado OTP "<estado_otp>"
    Entonces el sistema rechaza la operación por fallo de validación OTP
    Y no se debita saldo de "cta_act_01"

    Ejemplos:
      | estado_otp        |
      | otp_ausente       |
      | otp_mock_invalido |
      | otp_mock_expirado |

  @borde @idempotencia @prioridad-critica @TC-TRANSF-010
  Escenario: Idempotencia ante reenvío del mismo ID de transacción en menos de 5 segundos
    Dado que el usuario sintético "usr_titular_01" posee sesión válida sobre la cuenta activa "cta_act_01"
    Y la cuenta "cta_act_01" tiene un saldo disponible de 50000.00 ARS
    Cuando envía una transferencia de 10000.00 ARS hacia "cta_act_02" con ID "tx-mock-idem-001"
    Y reenvía la misma solicitud con ID "tx-mock-idem-001" a los 4.9 segundos
    Entonces se registra un único débito de 10060.00 ARS en "cta_act_01"
    Y el saldo final de "cta_act_01" es 39940.00 ARS

  @borde @seguridad @permisos @prioridad-critica @TC-TRANSF-011
  Escenario: Denegar transferencia sobre una cuenta origen perteneciente a otro cliente
    Dado que el usuario sintético "usr_titular_01" posee sesión válida
    Cuando intenta transferir 1000.00 ARS desde la cuenta ajena "cta_tercero_99" hacia "cta_act_02"
    Entonces el sistema deniega la operación por falta de permisos
    Y no expone información ni saldo de "cta_tercero_99"

  @borde @seguridad @sesion @prioridad-critica @TC-TRANSF-012
  Escenario: Rechazar transferencia con token de sesión expirado sin exponer secretos
    Dado que la sesión mockeada del usuario "usr_titular_01" se encuentra expirada
    Cuando intenta transferir 500.00 ARS desde "cta_act_01" hacia "cta_act_02"
    Entonces el sistema rechaza la solicitud por sesión inválida
    Y los registros de ejecución no contienen tokens ni datos personales reales
```
