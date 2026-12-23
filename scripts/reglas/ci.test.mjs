import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ci = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8').replaceAll('\r', '');

test('una corrida por PR, cada push a main y cancelación solo de PR superados', () => {
  assert.match(ci, /\non:\n  push:\n    branches: \[main\]\n  pull_request:\n/);
  assert.match(ci, /group: ci-.*pull_request.number \|\| github.sha/);
  assert.match(ci, /cancel-in-progress: .*github.event_name == 'pull_request'/);
});

test('los tres grupos del PR usan la misma revisión del back y condicionan el control obligatorio', () => {
  assert.match(ci, /parte: \[1, 2, 3\]/);
  assert.match(ci, /npm test -- --shard=.*matrix.parte.*\/3/);
  assert.equal(ci.match(/ref: .*needs.base.outputs.sha/g)?.length, 3);
  assert.match(ci, /build-and-test:\n    needs: \[base, pruebas\]/);
  assert.match(ci, /needs.pruebas.result/);
  assert.match(ci, /pull_request:success/);
  assert.match(ci, /push:skipped/);
  assert.match(ci, /- name: Probar\n        if: github.event_name == 'push'\n        run: npm test\n/);
});
