const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loader } = require('./helpers/navigation.cjs');

const load = () => loader({ '../api/client': { __esModule: true, default: { get: async () => ({ data: [] }) } } })('src/services/companyRoutes.ts');

test('company routes come from the database and skip routes without a mapped destination', () => {
  const { toCompanyRoutes } = load();
  const routes = toCompanyRoutes([
    { idRuta: 1, nombreRuta: 'Melchor - Flores', origen: 'Barrio El Campito', destino: 'Flores, Petén',
      origenLatitud: 17.0656, origenLongitud: -89.1522, destinoLatitud: 16.9289, destinoLongitud: -89.8925 },
    { idRuta: 2, nombreRuta: 'Sin destino', origen: 'A', destino: 'B', destinoLatitud: null, destinoLongitud: null },
    { idRuta: 3, nombreRuta: 'Cero', origen: 'A', destino: 'B', destinoLatitud: 0, destinoLongitud: 0 },
    { idRuta: 4, nombreRuta: '', origen: 'Melchor', destino: 'Tikal', destinoLatitud: '17.2220', destinoLongitud: '-89.6237' },
  ]);
  assert.equal(routes.map((r) => r.id).join(','), 'ruta-1,ruta-4');
  assert.equal(routes[0].destLat, 16.9289);
  assert.ok(routes[0].straightKm > 70 && routes[0].straightKm < 85);
  assert.equal(routes[1].name, 'Melchor → Tikal');
  assert.equal(routes[1].straightKm, undefined);
  assert.equal(toCompanyRoutes(null).length, 0);
});

test('pilot map has no hardcoded places from another city', () => {
  const root = path.resolve(__dirname, '..');
  const screen = fs.readFileSync(path.join(root, 'src/screens/LiveMapScreen.tsx'), 'utf8');
  assert.doesNotMatch(screen, /Quetzaltenango|Xela|Minerva/);
  assert.doesNotMatch(screen, /REGISTERED_BUS_ROUTES|POPULAR_LOCAL_PLACES/);
});
