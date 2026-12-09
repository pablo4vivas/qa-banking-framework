const http = require('http');

const cuentas = {
  'CTA-USER-01': { titular: 'user-token-01', estado: 'ACTIVA', saldo: 500000 },
  'CTA-AJENA-99': { titular: 'user-token-99', estado: 'ACTIVA', saldo: 900000 },
  'CTA-BLOQ-02': { titular: 'user-token-01', estado: 'BLOQUEADA', saldo: 100000 }
};

// Registro en memoria para control de idempotencia (ventana de 5 segundos)
const idempotencyCache = new Map();

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200);
    return res.end(JSON.stringify({ status: 'UP' }));
  }

  if (req.method === 'POST' && req.url === '/api/v1/transferencias') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const token = req.headers['authorization'];
      const idempotencyKey = req.headers['x-idempotency-key'];

      if (!token) {
        res.writeHead(401);
        return res.end(JSON.stringify({ codigo: 'ERR-AUTH-01', mensaje: 'Token requerido' }));
      }
      if (!idempotencyKey) {
        res.writeHead(400);
        return res.end(JSON.stringify({ codigo: 'ERR-IDEMP-00', mensaje: 'Header X-Idempotency-Key obligatorio' }));
      }

      // Validación de Idempotencia (< 5000 ms)
      const previo = idempotencyCache.get(idempotencyKey);
      if (previo && (Date.now() - previo.timestamp) < 5000) {
        res.writeHead(200);
        return res.end(JSON.stringify({
          ...previo.response,
          idempotente: true,
          mensaje: 'Operación ya procesada dentro de ventana de 5s. No se duplicó el débito.'
        }));
      }

      const { cuentaOrigen, destino, monto } = JSON.parse(body || '{}');
      const cuenta = cuentas[cuentaOrigen];

      if (!cuenta) {
        res.writeHead(404);
        return res.end(JSON.stringify({ codigo: 'ERR-CTA-01', mensaje: 'Cuenta inexistente' }));
      }
      // Prevención de IDOR: verificar que el token sea dueño de la cuenta
      if (cuenta.titular !== token) {
        res.writeHead(403);
        return res.end(JSON.stringify({ codigo: 'ERR-SEC-IDOR', mensaje: 'Acceso denegado a cuenta de otro titular' }));
      }
      if (cuenta.estado === 'BLOQUEADA') {
        res.writeHead(422);
        return res.end(JSON.stringify({ codigo: 'ERR-CTA-02', mensaje: 'Cuenta bloqueada o embargada' }));
      }
      if (typeof monto !== 'number' || monto < 100 || monto > 500000) {
        res.writeHead(400);
        return res.end(JSON.stringify({ codigo: 'ERR-MONTO', mensaje: 'Monto fuera de rango ($100 - $500.000)' }));
      }

      const totalDebitar = Number((monto * 1.006).toFixed(2));
      if (cuenta.saldo < totalDebitar) {
        res.writeHead(422);
        return res.end(JSON.stringify({ codigo: 'ERR-SALDO-01', mensaje: 'Saldo insuficiente + impuesto 0.6%' }));
      }

      cuenta.saldo = Number((cuenta.saldo - totalDebitar).toFixed(2));
      const respuesta = {
        codigo: 'OK-TRANSF',
        idTransaccion: idempotencyKey,
        monto,
        impuesto: Number((monto * 0.006).toFixed(2)),
        totalDebitado: totalDebitar,
        saldoRestante: cuenta.saldo
      };

      idempotencyCache.set(idempotencyKey, { timestamp: Date.now(), response: respuesta });
      res.writeHead(201);
      return res.end(JSON.stringify(respuesta));
    });
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not Found' }));
});

server.listen(3001, '127.0.0.1', () => console.log('Banking API running on 3001'));
