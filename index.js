const { createPublicKey, verify } = require('node:crypto');
const { createServer } = require('node:http');

const DISCORD_KEY_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_SIGNATURE_AGE_MS = 5 * 60 * 1000;

function createDiscordPublicKey(publicKeyHex) {
  if (!/^[\da-f]{64}$/i.test(publicKeyHex)) {
    throw new Error('DISCORD_PUBLIC_KEY must be a 32-byte hexadecimal value');
  }

  return createPublicKey({
    key: Buffer.concat([DISCORD_KEY_PREFIX, Buffer.from(publicKeyHex, 'hex')]),
    format: 'der',
    type: 'spki'
  });
}

async function readBody(request) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of request) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { 'content-type': 'application/json' });
  response.end(JSON.stringify(payload));
}

function isValidRequest(publicKey, signatureHex, timestamp, body) {
  if (!/^[\da-f]{128}$/i.test(signatureHex) || !/^\d+$/.test(timestamp)) {
    return false;
  }

  const requestTime = Number(timestamp) * 1000;
  if (!Number.isSafeInteger(requestTime) ||
      Math.abs(Date.now() - requestTime) > MAX_SIGNATURE_AGE_MS) {
    return false;
  }

  try {
    return verify(
      null,
      Buffer.concat([Buffer.from(timestamp), body]),
      publicKey,
      Buffer.from(signatureHex, 'hex')
    );
  } catch {
    return false;
  }
}

function createInteractionServer(publicKeyHex) {
  const publicKey = createDiscordPublicKey(publicKeyHex);

  return createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      response.writeHead(200, { 'content-type': 'text/plain' });
      response.end('ok');
      return;
    }

    if (request.method !== 'POST' || request.url !== '/interactions') {
      response.writeHead(404);
      response.end();
      return;
    }

    let body;
    try {
      body = await readBody(request);
    } catch (error) {
      response.writeHead(error.statusCode || 400);
      response.end();
      return;
    }

    const signature = request.headers['x-signature-ed25519'];
    const timestamp = request.headers['x-signature-timestamp'];
    if (typeof signature !== 'string' || typeof timestamp !== 'string' ||
        !isValidRequest(publicKey, signature, timestamp, body)) {
      response.writeHead(401);
      response.end();
      return;
    }

    let interaction;
    try {
      interaction = JSON.parse(body.toString('utf8'));
    } catch {
      sendJson(response, 400, { error: 'Invalid JSON' });
      return;
    }

    if (interaction.type === 1) {
      sendJson(response, 200, { type: 1 });
      return;
    }

    if (interaction.type === 2 && interaction.data?.name === 'demo') {
      sendJson(response, 200, {
        type: 4,
        data: {
          content: 'Demo: registro ficticio de prueba. No se consultaron datos reales.',
          flags: 64
        }
      });
      return;
    }

    sendJson(response, 200, {
      type: 4,
      data: { content: 'Comando no reconocido.', flags: 64 }
    });
  });
}

if (require.main === module) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY;
  const port = Number(process.env.PORT || 3000);

  if (!publicKey) {
    throw new Error('Set DISCORD_PUBLIC_KEY in the environment');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port');
  }

  const server = createInteractionServer(publicKey);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Discord interactions server listening on port ${port}`);
  });
}

module.exports = { createInteractionServer };
