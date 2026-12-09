import { Page, Locator } from '@playwright/test';

export class TransferenciaPage {
  readonly page: Page;
  readonly cuentaOrigenSelect: Locator;
  readonly destinoInput: Locator;
  readonly montoInput: Locator;
  readonly otpInput: Locator;
  readonly transferirBtn: Locator;
  readonly resultadoAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.cuentaOrigenSelect = page.locator('#cuenta-origen');
    this.destinoInput = page.locator('#destino');
    this.montoInput = page.locator('#monto');
    this.otpInput = page.locator('#otp');
    this.transferirBtn = page.locator('#btn-transferir');
    this.resultadoAlert = page.locator('#resultado');
  }

  async goto() {
    await this.page.goto('/');
  }

  async realizarTransferencia(cuenta: string, destino: string, monto: string, otp?: string) {
    await this.cuentaOrigenSelect.selectOption(cuenta);
    await this.destinoInput.fill(destino);
    await this.montoInput.fill(monto);
    if (otp !== undefined) {
      await this.otpInput.fill(otp);
    }
    await this.transferirBtn.click();
  }
}
