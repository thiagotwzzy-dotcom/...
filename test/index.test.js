const assert = require('node:assert/strict');
const { once } = require('node:events');
const { generateKeyPairSync, sign } = require('node:crypto');
const test = require('node:test');
const { createInteractionServer } = require('../index');

function makeKeyPair() {
  const pair = generateKeyPairSync('ed25519');
  const der = pair.publicKey.export({ format: 'der', type: 'spki' });
  return { ...pair, publicKeyHex: der.subarray(-32).toString('hex') };
}

async function startServer(publicKeyHex) {
  const server = createInteractionServer(publicKeyHex);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  return { server, url: `http://127.0.0.1:${port}` };
}

function signedHeaders(privateKey, body, timestamp = String(Math.floor(Date.now() / 1000))) {
  const signature = sign(
    null,
    Buffer.from(timestamp + body),
    privateKey
  ).toString('hex');
  return {
    'content-type': 'application/json',
    'x-signature-ed25519': signature,
    'x-signature-timestamp': timestamp
  };
}

test('health endpoint responds without Discord credentials', async t => {
  const { publicKeyHex } = makeKeyPair();
  const { server, url } = await startServer(publicKeyHex);
  t.after(() => server.close());

  const response = await fetch(`${url}/health`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'ok');
});

test('signed /demo command returns only synthetic data privately', async t => {
  const { privateKey, publicKeyHex } = makeKeyPair();
  const { server, url } = await startServer(publicKeyHex);
  t.after(() => server.close());

  const body = JSON.stringify({ type: 2, data: { name: 'demo' } });
  const response = await fetch(`${url}/interactions`, {
    method: 'POST',
    headers: signedHeaders(privateKey, body),
    body
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    type: 4,
    data: {
      content: 'Demo: registro ficticio de prueba. No se consultaron datos reales.',
      flags: 64
    }
  });
});

test('rejects invalid signatures', async t => {
  const { publicKeyHex } = makeKeyPair();
  const { server, url } = await startServer(publicKeyHex);
  t.after(() => server.close());

  const body = JSON.stringify({ type: 1 });
  const response = await fetch(`${url}/interactions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-signature-ed25519': '0'.repeat(128),
      'x-signature-timestamp': String(Math.floor(Date.now() / 1000))
    },
    body
  });

  assert.equal(response.status, 401);
});

test('rejects stale signed requests', async t => {
  const { privateKey, publicKeyHex } = makeKeyPair();
  const { server, url } = await startServer(publicKeyHex);
  t.after(() => server.close());

  const body = JSON.stringify({ type: 1 });
  const oldTimestamp = String(Math.floor(Date.now() / 1000) - 600);
  const response = await fetch(`${url}/interactions`, {
    method: 'POST',
    headers: signedHeaders(privateKey, body, oldTimestamp),
    body
  });

  assert.equal(response.status, 401);
});
