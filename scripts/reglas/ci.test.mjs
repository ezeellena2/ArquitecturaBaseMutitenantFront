import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ci = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8').replaceAll('\r', '');
const trabajo = (nombre) => ci.match(new RegExp('\\n  ' + nombre + ':\\n(?:(?:    .*|\\s*)\\n|  #.*\\n)+'))[0];

test('una corrida por PR, cada push a main, de noche y a mano; se cancelan solo los PR superados', () => {
  assert.match(ci, /\non:\n  push:\n    branches: \[main\]\n  pull_request:\n  schedule:\n    - cron: .*\n  workflow_dispatch:\n/);
  assert.match(ci, /group: ci-.*event_name.*pull_request.number \|\| github.sha/);
  assert.match(ci, /cancel-in-progress: .*github.event_name == 'pull_request'/);
});

test('todos usan la misma revisión del back y el control obligatorio depende de cada trabajo', () => {
  assert.equal(ci.match(/ref: .*needs.alcance.outputs.back/g)?.length, 3);
  assert.match(trabajo('build-and-test'), /needs: \[alcance, comprobaciones, pruebas\]\n    if: always\(\)/);
  assert.match(trabajo('build-and-test'), /node scripts\/tocado\/cierre\.mjs/);
  assert.match(trabajo('pruebas'), /PRUEBAS: .*matrix.pruebas.*\n        run: node scripts\/tocado\/probar\.mjs/);
});

test('nunca se sacan los tipos, el lint, los contratos, las reglas, el tamaño ni las dependencias', () => {
  const fijo = trabajo('comprobaciones');
  for (const paso of ['npx tsc -b', 'npm run lint', 'npm run contracts:check', 'node scripts/reglas/cambio.mjs --desde', 'npm run tamano', 'npm audit --audit-level=high'])
    assert.ok(fijo.includes(paso), paso);
  assert.doesNotMatch(fijo, /continue-on-error/);
});

test('cada trabajo tiene los permisos mínimos y solo el aviso escribe', () => {
  assert.match(ci, /\npermissions:\n  contents: read\n/);
  assert.equal(ci.match(/: write/g)?.length, 1);
  assert.match(trabajo('aviso-main'), /issues: write/);
  assert.match(trabajo('aviso-main'), /event_name != 'pull_request' && github.ref == 'refs\/heads\/main'/);
});
