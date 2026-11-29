'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const { askAssistant } = require('../../server');

const MESSAGES = [{ role: 'user', content: '¿Qué es DylanOS?' }];

// Servidor falso compatible con OpenAI que registra los modelos solicitados.
async function startUpstream(respond) {
  const models = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const payload = JSON.parse(body || '{}');
      models.push(payload.model);
      respond(payload.model, res);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    models,
    baseUrl: `http://127.0.0.1:${server.address().port}/v1`,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

function jsonReply(res, model) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    choices: [{ message: { role: 'assistant', content: `respuesta de ${model}` } }]
  }));
}

function setEnv(baseUrl, model) {
  process.env.AI_API_KEY = 'test-key';
  process.env.AI_BASE_URL = baseUrl;
  process.env.AI_MODEL = model;
}

test('reintenta con un modelo de respaldo cuando el principal está retirado', async () => {
  const upstream = await startUpstream((model, res) => {
    if (model === 'modelo-retirado') {
      res.writeHead(410, { 'Content-Type': 'application/problem+json' });
      res.end(JSON.stringify({ title: 'Gone', status: 410 }));
      return;
    }
    jsonReply(res, model);
  });
  setEnv(upstream.baseUrl, 'modelo-retirado');

  try {
    const reply = await askAssistant(MESSAGES);
    assert.match(reply, /^respuesta de /);
    assert.equal(upstream.models[0], 'modelo-retirado');
    assert.equal(upstream.models.length, 2);
  } finally {
    await upstream.close();
    delete process.env.AI_API_KEY;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_MODEL;
  }
});

test('no reintenta si el proveedor falla por un error real', async () => {
  const upstream = await startUpstream((model, res) => {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'boom' }));
  });
  setEnv(upstream.baseUrl, 'modelo-activo');

  try {
    await assert.rejects(askAssistant(MESSAGES), error => error.statusCode === 502);
    assert.deepEqual(upstream.models, ['modelo-activo']);
  } finally {
    await upstream.close();
    delete process.env.AI_API_KEY;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_MODEL;
  }
});

test('sin API key responde 503 sin llamar al proveedor', async () => {
  delete process.env.AI_API_KEY;
  await assert.rejects(askAssistant(MESSAGES), error => error.statusCode === 503);
});
