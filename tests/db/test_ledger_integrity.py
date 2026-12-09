import sqlite3
import unittest

class TestBankingLedgerSQL(unittest.TestCase):
    def setUp(self):
        # Base de datos contable en memoria simulando el Core Bancario
        self.conn = sqlite3.connect(':memory:')
        self.cursor = self.conn.cursor()
        self.cursor.executescript('''
            CREATE TABLE cuentas (
                id_cuenta TEXT PRIMARY KEY,
                saldo REAL NOT NULL CHECK (saldo >= 0)
            );
            CREATE TABLE movimientos (
                id_tx TEXT PRIMARY KEY,
                cuenta_origen TEXT NOT NULL,
                cuenta_destino TEXT NOT NULL,
                monto_neto REAL NOT NULL,
                impuesto_06 REAL NOT NULL,
                total_debitado REAL NOT NULL,
                FOREIGN KEY (cuenta_origen) REFERENCES cuentas(id_cuenta)
            );

            INSERT INTO cuentas VALUES ('CTA-USER-01', 10000.00);
            INSERT INTO cuentas VALUES ('CTA-DEST-02', 5000.00);
        ''')

    def test_integridad_contable_transferencia_hu101(self):
        # Simular transferencia de $1.000,00 (Impuesto 0.6% = $6,00 | Total debitado = $1.006,00)
        monto = 1000.00
        impuesto = round(monto * 0.006, 2)
        total_debito = round(monto + impuesto, 2)

        self.cursor.execute("UPDATE cuentas SET saldo = saldo - ? WHERE id_cuenta = 'CTA-USER-01'", (total_debito,))
        self.cursor.execute("UPDATE cuentas SET saldo = saldo + ? WHERE id_cuenta = 'CTA-DEST-02'", (monto,))
        self.cursor.execute(
            "INSERT INTO movimientos VALUES ('TX-SQL-001', 'CTA-USER-01', 'CTA-DEST-02', ?, ?, ?)",
            (monto, impuesto, total_debito)
        )
        self.conn.commit()

        # Auditoría SQL 1: Verificar ecuación contable exacta en tabla de movimientos
        descuadres = self.cursor.execute('''
            SELECT COUNT(*) FROM movimientos
            WHERE ROUND(monto_neto + impuesto_06, 2) != ROUND(total_debitado, 2)
        ''').fetchone()[0]
        self.assertEqual(descuadres, 0, "Se detectaron asientos contables descuadrados")

        # Auditoría SQL 2: Verificar saldos finales en cuentas
        saldo_origen = self.cursor.execute("SELECT saldo FROM cuentas WHERE id_cuenta = 'CTA-USER-01'").fetchone()[0]
        saldo_destino = self.cursor.execute("SELECT saldo FROM cuentas WHERE id_cuenta = 'CTA-DEST-02'").fetchone()[0]
        self.assertEqual(saldo_origen, 8994.00)
        self.assertEqual(saldo_destino, 6000.00)

    def tearDown(self):
        self.conn.close()

if __name__ == '__main__':
    unittest.main()
