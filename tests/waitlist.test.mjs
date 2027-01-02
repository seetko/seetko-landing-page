// node --test tests/*.test.mjs
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST } from '../api/waitlist.mjs';

let calls;
let answers;
globalThis.fetch = async (url, options) => {
  calls.push({ url, body: options.body && JSON.parse(options.body) });
  const status = answers.shift();
  if (!status) throw new TypeError('réseau coupé');
  return new Response('{}', { status });
};
console.error = () => {};

beforeEach(() => {
  calls = [];
  answers = [201];
  process.env.RESEND_WAITLIST_KEY = 'cle';
  process.env.RESEND_WAITLIST_SEGMENT = 'seg';
});

const send = async (body, type = 'application/json') =>
  (
    await POST(
      new Request('https://seetko.com/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': type },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
    )
  ).status;

test('ajoute l’e-mail nettoyé à la liste', async () => {
  assert.equal(await send({ email: ' Awa@Exemple.SN ' }), 200);
  assert.deepEqual(calls, [
    {
      url: 'https://api.resend.com/contacts',
      body: { email: 'awa@exemple.sn', segments: [{ id: 'seg' }] },
    },
  ]);
});

test('contact déjà connu : ajouté à la liste, sans erreur', async () => {
  answers = [409, 200];
  assert.equal(await send({ email: 'awa+1@exemple.sn' }), 200);
  assert.equal(calls[1].url, 'https://api.resend.com/contacts/awa%2B1%40exemple.sn/segments/seg');
});

test('refuse une saisie invalide sans appeler Resend', async () => {
  for (const email of ['', 'awa', 'awa@exemple', 'a b@c.sn', 42, `${'a'.repeat(250)}@b.sn`])
    assert.equal(await send({ email }), 400);
  assert.equal(await send('pas du json'), 400);
  assert.equal(await send('null'), 400);
  assert.equal(await send('email=awa@exemple.sn', 'application/x-www-form-urlencoded'), 415);
  assert.equal(calls.length, 0);
});

test('robot : réponse normale, rien d’enregistré', async () => {
  assert.equal(await send({ email: 'awa@exemple.sn', site: 'http://spam' }), 200);
  assert.equal(calls.length, 0);
});

test('signale l’échec quand Resend refuse, ne répond pas ou n’est pas réglé', async () => {
  answers = [500, 404];
  assert.equal(await send({ email: 'awa@exemple.sn' }), 502);
  answers = [];
  assert.equal(await send({ email: 'awa@exemple.sn' }), 502);
  delete process.env.RESEND_WAITLIST_KEY;
  assert.equal(await send({ email: 'awa@exemple.sn' }), 500);
});
