// OCPI integration routes + scheduled sync + manual-override protection.
//
// - POST /api/ev/ocpi-sync  : admin-triggered sync of one connection.
// - cronAdd                  : periodic sync of all auto_sync connections.
// - onRecordUpdateRequest    : when an admin edits an integrated station, mark
//                              the changed fields as manual overrides so the
//                              next OCPI sync preserves them (precedence rule).

routerAdd('POST', '/api/ev/ocpi-sync', (e) => {
  const auth = e.auth;
  if (!auth || auth.collection().name !== 'users') throw new UnauthorizedError('Entre na sua conta para continuar.');
  if (auth.getString('role') !== 'admin') throw new ForbiddenError('Acesso exclusivo da administração.');
  const data = e.requestInfo().body || {};
  const id = String(data.id || '');
  if (!id) throw new BadRequestError('Informe a conexão OCPI.');
  const result = require(__hooks + '/ocpi.js').syncConnection($app, id);
  return e.json(200, result);
}, $apis.requireAuth('users'));

// Periodic sync: every 6 hours, sync connections with auto_sync enabled.
// Runs only while PocketBase is serving (preview open / published site awake).
// Enable always-on when a real operator is connected so it runs unattended.
cronAdd('ocpi-sync', '0 */6 * * *', () => {
  const conns = $app.findRecordsByFilter('ocpi_connections', "auto_sync = true && status != 'disabled'", '', 0, 0, {});
  const sync = require(__hooks + '/ocpi.js').syncConnection;
  conns.forEach((c) => {
    try { sync($app, c.id); } catch (err) {
      $app.logger().error('ocpi sync failed', 'connection', c.id, 'err', String(err));
    }
  });
});

// Track manual edits on integrated stations: changed fields are recorded in
// `manual_overrides` so the OCPI sync skips them. Fires on REST updates only
// (admin form), not on internal `app.save()` calls made by the sync service.
onRecordUpdateRequest((e) => {
  const rec = e.record;
  const origin = rec.getString('origin');
  if (origin !== 'integrated' && origin !== 'manual_integrated') { e.next(); return; }
  const body = e.requestInfo().body || {};
  const tracked = ['name','operator_name','operator_color','station_operator','address','city','state','cep','description','phone','power_kw','individual_power','connector','technology','num_chargers','num_connectors','available_connectors','occupied_connectors','unavailable_connectors','price_per_kwh','parking_fee','activation_fee','other_fees','hours','website','navigation_url','observations','status','sponsored','featured','published','is_free'];
  const previous = rec.original();
  let overrides = previous.getStringSlice('manual_overrides');
  if (!Array.isArray(overrides)) overrides = [];
  let changed = false;
  if (previous.getFloat('latitude') !== rec.getFloat('latitude') || previous.getFloat('longitude') !== rec.getFloat('longitude')) {
    for (const field of ['latitude','longitude']) if (!overrides.includes(field)) overrides.push(field);
    changed = true;
  }
  tracked.forEach((f) => {
    if (body[f] === undefined) return;
    if (String(previous.get(f) ?? '') !== String(rec.get(f) ?? '')) {
      if (overrides.indexOf(f) === -1) { overrides.push(f); changed = true; }
    }
  });
  if (changed) {
    rec.set('manual_overrides', overrides);
    if (origin === 'integrated') rec.set('origin', 'manual_integrated');
  }
  e.next();
}, 'map_stations');

onRecordValidate((e) => {
  const lat = e.record.getFloat('latitude');
  const lon = e.record.getFloat('longitude');
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) throw new BadRequestError('Informe as coordenadas do carregador.');
  e.next();
}, 'map_stations');

onRecordAfterCreateSuccess((e) => {
  e.next();
  if (e.record.getBool('auto_sync')) require(__hooks + '/ocpi.js').syncConnection($app, e.record.id);
}, 'ocpi_connections');

onRecordCreateRequest((e) => {
  const body = e.requestInfo().body || {};
  for (const key of ['latitude', 'longitude']) {
    if (body[key] == null || !String(body[key]).trim() || !isFinite(Number(body[key]))) {
      throw new BadRequestError('Informe latitude e longitude.');
    }
  }
  e.next();
}, 'map_stations');
