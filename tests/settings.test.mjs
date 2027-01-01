import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.document = { getElementById: () => null }; const { clean } = await import('../js/settings.js');
test('configurações: valores estranhos voltam ao limite ou ao padrão', () => {
  assert.equal(clean().size, 100); assert.equal(clean({ size: 9999 }).size, 160); assert.equal(clean({ size: 1 }).size, 60); assert.equal(clean({ size: '80', swap: 1, quality: 'x' }).size, 100);
  const s = clean({ size: 130, swap: true, vibrate: false, volume: 0, quality: 'leve', lixo: 1 }); assert.deepEqual(s, { size: 130, opacity: 95, sense: 100, swap: true, vibrate: false, music: 0, sound: 0, voice: 0, quality: 'leve', skip: false });
});
