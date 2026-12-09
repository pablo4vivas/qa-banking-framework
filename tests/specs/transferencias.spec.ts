import { test, expect } from '@playwright/test';
import { TransferenciaPage } from '../pages/TransferenciaPage';
import datos from '../../data/transferencias/escenarios.json';

test.describe('HU-101: Transferencias Inmediatas', () => {
  let transferenciaPage: TransferenciaPage;

  test.beforeEach(async ({ page }) => {
    transferenciaPage = new TransferenciaPage(page);
    await transferenciaPage.goto();
  });

  test('TC-TRANSF-001: Transferencia exitosa con monto mínimo ($100)', async () => {
    await transferenciaPage.realizarTransferencia('ACTIVA', datos.destinoValido, datos.montos.minimoValido);
    await expect(transferenciaPage.resultadoAlert).toContainText('OK-TRANSF');
    await expect(transferenciaPage.resultadoAlert).toContainText('$100.60');
  });

  test('TC-TRANSF-002: Rechazo por valor límite inferior ($99.99)', async () => {
    await transferenciaPage.realizarTransferencia('ACTIVA', datos.destinoValido, datos.montos.bajoMinimo);
    await expect(transferenciaPage.resultadoAlert).toContainText('ERR-MONTO-MIN');
  });

  test('TC-TRANSF-003: Transferencia > $200.000 aprobada con OTP válido', async () => {
    await transferenciaPage.realizarTransferencia('ACTIVA', datos.destinoValido, datos.montos.requiereOtp, datos.otpValido);
    await expect(transferenciaPage.resultadoAlert).toContainText('OK-TRANSF');
  });

  test('TC-TRANSF-004: Rechazo en monto > $200.000 con OTP inválido', async () => {
    await transferenciaPage.realizarTransferencia('ACTIVA', datos.destinoValido, datos.montos.requiereOtp, datos.otpInvalido);
    await expect(transferenciaPage.resultadoAlert).toContainText('ERR-OTP-01');
  });

  test('TC-TRANSF-005: Rechazo por saldo insuficiente + impuesto 0.6% (ERR-SALDO-01)', async () => {
    await transferenciaPage.realizarTransferencia('SALDO_BAJO', datos.destinoValido, '500');
    await expect(transferenciaPage.resultadoAlert).toContainText('ERR-SALDO-01');
  });

  test('TC-TRANSF-006: Rechazo por cuenta bloqueada (ERR-CTA-02)', async () => {
    await transferenciaPage.realizarTransferencia('BLOQUEADA', datos.destinoValido, datos.montos.minimoValido);
    await expect(transferenciaPage.resultadoAlert).toContainText('ERR-CTA-02');
  });
});
