import { test, expect } from '@playwright/test';

const API_URL = 'http://127.0.0.1:3001/api/v1/transferencias';

test.describe('API HU-101: Contratos, Idempotencia y Seguridad Bancaria', () => {

  test('TC-API-001: Transferencia válida debita monto + 0.6% de impuesto (HTTP 201)', async ({ request }) => {
    const res = await request.post(API_URL, {
      headers: {
        'Authorization': 'user-token-01',
        'X-Idempotency-Key': `TX-${Date.now()}-01`
      },
      data: {
        cuentaOrigen: 'CTA-USER-01',
        destino: 'alias.sintetico.test',
        monto: 1000
      }
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.codigo).toBe('OK-TRANSF');
    expect(body.impuesto).toBe(6);
    expect(body.totalDebitado).toBe(1006);
  });

  test('TC-API-002: Idempotencia - Reenvío en < 5s no duplica el débito en cuenta', async ({ request }) => {
    const txKey = `TX-IDEMP-${Date.now()}`;
    const payload = {
      cuentaOrigen: 'CTA-USER-01',
      destino: 'alias.sintetico.test',
      monto: 2000
    };

    // Primer envío: debe debitar ($2012)
    const res1 = await request.post(API_URL, {
      headers: { 'Authorization': 'user-token-01', 'X-Idempotency-Key': txKey },
      data: payload
    });
    expect(res1.status()).toBe(201);
    const body1 = await res1.json();

    // Segundo envío inmediato (< 5s) con misma llave: debe devolver 200 sin volver a descontar saldo
    const res2 = await request.post(API_URL, {
      headers: { 'Authorization': 'user-token-01', 'X-Idempotency-Key': txKey },
      data: payload
    });
    expect(res2.status()).toBe(200);
    const body2 = await res2.json();
    expect(body2.idempotente).toBe(true);
    expect(body2.saldoRestante).toBe(body1.saldoRestante);
  });

  test('TC-API-003: Seguridad IDOR - Bloqueo al intentar operar sobre cuenta de otro titular (HTTP 403)', async ({ request }) => {
    const res = await request.post(API_URL, {
      headers: {
        'Authorization': 'user-token-01',
        'X-Idempotency-Key': `TX-IDOR-${Date.now()}`
      },
      data: {
        cuentaOrigen: 'CTA-AJENA-99',
        destino: 'alias.atacante.test',
        monto: 500
      }
    });

    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.codigo).toBe('ERR-SEC-IDOR');
  });

  test('TC-API-004: Rechazo de saldo insuficiente considerando impuesto 0.6% (ERR-SALDO-01)', async ({ request }) => {
    const res = await request.post(API_URL, {
      headers: {
        'Authorization': 'user-token-01',
        'X-Idempotency-Key': `TX-SALDO-${Date.now()}`
      },
      data: {
        cuentaOrigen: 'CTA-USER-01',
        destino: 'alias.sintetico.test',
        monto: 499000
      }
    });

    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.codigo).toBe('ERR-SALDO-01');
  });
});
