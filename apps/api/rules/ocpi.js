// OCPI synchronization service (runs in the threads of apps/api).
//
// Imports locations/EVSEs/connectors/tariffs from a connected operator's OCPI
// endpoint into the centralized `map_stations` base. Respects manual overrides
// (fields an admin edited on an integrated station are never overwritten by a
// re-sync), deduplicates by OCPI location id, marks missing points as soft
// deleted, and records sync metadata + errors on the connection record.
//
// No operator is connected yet: when `base_url`/`token` are absent the sync
// returns `{ configured: false }` instead of inventing data. The architecture
// is ready to plug in real credentials.

// Fields the operator controls via OCPI; the sync may update these on
// `integrated` stations. On `manual_integrated` stations only the live
// availability/status fields are refreshed (descriptive fields are protected).
var OPERATOR_FIELDS = [
  "name", "operator_name", "address", "city", "state", "country",
  "latitude", "longitude", "power_kw", "individual_power", "charger_powers", "connector", "technology",
  "num_chargers", "num_connectors", "price_per_kwh", "parking_fee",
  "activation_fee", "other_fees", "hours", "website",
];
var LIVE_FIELDS = [
  "status", "available_connectors", "occupied_connectors",
  "unavailable_connectors",
];

function num(v) {
  var n = Number(v);
  return isFinite(n) ? n : 0;
}

function str(v) {
  return v === null || v === undefined ? "" : String(v);
}

// Normalize an OCPI location (+ its EVSEs/connectors) into map_stations fields.
function normalizeLocation(loc, connection) {
  if (!loc || !str(loc.id).trim() || loc.publish === false) return null;
  function valid(p) {
    return p && str(p.latitude).trim() && str(p.longitude).trim() &&
      Math.abs(Number(p.latitude)) <= 90 && Math.abs(Number(p.longitude)) <= 180 &&
      (Number(p.latitude) !== 0 || Number(p.longitude) !== 0);
  }
  var coords = loc.coordinates || loc;
  var chargers = loc.evses || [];
  if (!valid(coords) || chargers.length === 1) {
    var exact = chargers.find(function (charger) { return valid(charger.coordinates); });
    if (exact) coords = exact.coordinates;
  }
  if (!valid(coords)) return null;
  var lat = coords.latitude;
  var lon = coords.longitude;

  // Aggregate EVSEs + connectors.
  var evses = loc.evses || [];
  var connectors = [];
  var totalEvses = evses.length;
  var available = 0;
  var occupied = 0;
  var unavailable = 0;
  var maxPower = 0;
  var powers = [];
  var techSet = {};

  evses.forEach(function (evse) {
    (evse.connectors || []).forEach(function (c) {
      connectors.push(c);
      if (c.max_electric_power) {
        var kw = Number(c.max_electric_power) / 1000;
        if (isFinite(kw) && kw > 0) {
          powers.push(kw);
          maxPower = Math.max(maxPower, kw);
        }
      }
      if (c.standard) techSet[c.standard] = true;
    });
    var st = str(evse.status);
    if (st === "AVAILABLE") available++;
    else if (st === "CHARGING" || st === "RESERVED") occupied++;
    else if (st === "INOPERATIVE" || st === "OUTOFORDER" || st === "PLANNED" || st === "REMOVED") unavailable++;
  });

  var connectorNames = connectors.map(function (c) {
    var s = str(c.standard);
    if (s === "IEC_62196_T2") return "Type 2";
    if (s === "IEC_62196_T2_COMBO") return "CCS2";
    if (s === "CHADEMO") return "CHAdeMO";
    if (s === "IEC_60309_2_SINGLE_16") return "Schuko";
    return s || "Conector";
  });

  var dc = techSet.CHADEMO || techSet.IEC_62196_T2_COMBO || connectors.some(function(c){ return c.power_type === "DC"; });
  var ac = techSet.IEC_62196_T2 || connectors.some(function(c){ return /^AC/.test(c.power_type); });
  var tech = dc && ac ? "AC/DC" : dc ? "DC" : ac ? "AC" : "";
  if (!tech && ["AC","DC","AC/DC"].indexOf(loc.technology) >= 0) tech = loc.technology;

  // Tariff (best-effort, first applicable).
  var tariff = "";
  var pricePerKwh = 0;
  if (loc.tariffs && loc.tariffs.length) {
    var t = loc.tariffs[0];
    if (t.elements && t.elements.length && t.elements[0].price_components && t.elements[0].price_components.length) {
      var pc = t.elements[0].price_components[0];
      if (pc.type === "ENERGY" && pc.price) {
        pricePerKwh = Number(pc.price);
        tariff = str(t.currency || "BRL");
      }
    }
  }

  var operatorName = str(connection.get("name"));

  return {
    name: str(loc.name) || (operatorName + " · Eletroposto"),
    operator_name: operatorName,
    address: str(loc.address),
    city: str(loc.city),
    state: str(loc.state || loc.country),
    country: str(loc.country) || "Brasil",
    latitude: Number(lat),
    longitude: Number(lon),
    power_kw: maxPower || num(loc.power_kw),
    charger_powers: powers,
    individual_power: maxPower || num(loc.individual_power),
    connector: connectorNames.join(", ") || str(loc.connector) || "Não informado",
    technology: tech,
    num_chargers: totalEvses || num(loc.num_chargers),
    num_connectors: connectors.length,
    available_connectors: available,
    occupied_connectors: occupied,
    unavailable_connectors: unavailable,
    price_per_kwh: pricePerKwh || 0,
    currency: tariff || "BRL",
    hours: loc.opening_times && loc.opening_times.twentyfourseven ? "24 horas" : str(loc.hours),
    status: available > 0 ? "available" : occupied > 0 ? "occupied" : unavailable > 0 ? "offline" : "unknown",
    ocpi_location_id: str(loc.id),
    ocpi_evse_uid: evses.length ? str(evses[0].uid) : "",
  };
}

function findExisting(app, locId, lat, lon, operator) {
  // Dedup by OCPI location id first, then by exact coordinates.
  if (locId) {
    var byId = app.findRecordsByFilter("map_stations", "ocpi_location_id = {:i} && ocpi_operator_id = {:op}", "", 0, 0, { i: locId, op: operator });
    if (byId.length) return byId[0];
  }
  if (isFinite(lat) && isFinite(lon)) {
    var byCoord = app.findRecordsByFilter(
      "map_stations",
      "latitude = {:lat} && longitude = {:lon} && origin = 'manual' && deleted = false",
      "", 0, 0,
      { lat: lat, lon: lon },
    );
    if (byCoord.length) return byCoord[0];
  }
  return null;
}

function syncConnection(app, connectionId) {
  var conn = app.findRecordById("ocpi_connections", String(connectionId || ""));
  var baseUrl = str(conn.get("base_url"));
  var token = str(conn.get("token"));

  var custom = conn.getString("integration_type") === "api";
  var headers = { Accept: "application/json" };
  var method = conn.getString("auth_method");
  if (conn.getString("status") === "disabled") return { configured: false, id: conn.id };
  // 2.2.1 asks for the key in Base64; the older versions send it as it is.
  if (!custom && token) headers.Authorization = "Token " + (conn.getString("version") === "2.2.1" ? Buffer.from(token, "utf8").toString("base64") : token);
  if (custom && method === "api_key" && conn.getString("api_key")) headers["X-API-Key"] = conn.getString("api_key");
  if (custom && method === "bearer" && conn.getString("access_token")) headers.Authorization = "Bearer " + conn.getString("access_token");
  if (!baseUrl || (!headers.Authorization && !headers["X-API-Key"])) {
    conn.set("status", "not_configured");
    conn.set("last_error", "Base URL e token não configurados para esta operadora.");
    app.save(conn);
    return { configured: false, id: conn.id, name: conn.getString("name") };
  }

  var now = new Date().toISOString();
  var report = { configured: true, id: conn.id, name: conn.getString("name"), imported: 0, updated: 0, unchanged: 0, removed: 0, errors: 0, at: now };

  try {
    if (!/^https:\/\//i.test(baseUrl)) throw new Error("Use um endpoint HTTPS.");
    var url = custom ? baseUrl : baseUrl.replace(/\/$/, "") + "/locations";
    var locations = [];
    var pages = 0;
    while (url) {
      if (++pages > 100) throw new Error("Limite de páginas atingido.");
      var res = $http.send({ url: url, method: "GET", headers: headers, timeout: 25 });
      if (res.statusCode !== 200) throw new Error("HTTP " + res.statusCode);
      var body = res.json || {};
      var batch = body.data || body.stations || body;
      if (!Array.isArray(batch) || (body.status_code && Number(body.status_code) !== 1000)) throw new Error("Lista de eletropostos inválida.");
      locations = locations.concat(batch);
      var next = /<([^>]+)>;\s*rel="?next"?/i.exec(str(res.headers.Link || res.headers.link));
      url = next ? next[1] : "";
      if (url && url.split("/").slice(0,3).join("/") !== baseUrl.split("/").slice(0,3).join("/")) throw new Error("Origem da paginação inválida.");
    }
    if (!locations.length) throw new Error("Lista vazia. Pontos anteriores mantidos.");

    var col = app.findCollectionByNameOrId("map_stations");
    var seenIds = {};

    locations.forEach(function (loc) {
      try {
        var data = normalizeLocation(loc, conn);
        if (!data) { report.errors++; return; }
        seenIds[data.ocpi_location_id] = true;

        var existing = findExisting(app, data.ocpi_location_id, data.latitude, data.longitude, conn.id);
        var nowIso = new Date().toISOString();

        if (!existing) {
          // New integrated station.
          var rec = new Record(col);
          Object.keys(data).forEach(function (k) { rec.set(k, data[k]); });
          rec.set("origin", "integrated");
          rec.set("source", custom ? "api" : "ocpi");
          rec.set("source_id", "ocpi_" + conn.id + "_" + data.ocpi_location_id);
          rec.set("ocpi_operator_id", conn.id);
          rec.set("ocpi_last_sync", nowIso);
          rec.set("ocpi_sync_error", "");
          rec.set("deleted", false);
          rec.set("published", true);
          rec.set("reliability", "confirmed");
          app.save(rec);
          report.imported++;
        } else {
          var origin = str(existing.get("origin"));
          if (origin === "manual") {
            // Admin-created station matching an OCPI location: link without
            // overwriting admin data, promote to manual_integrated.
            existing.set("ocpi_location_id", data.ocpi_location_id);
            existing.set("ocpi_operator_id", conn.id);
            existing.set("ocpi_evse_uid", data.ocpi_evse_uid);
            existing.set("ocpi_last_sync", nowIso);
            existing.set("ocpi_sync_error", "");
            existing.set("origin", "manual_integrated");
            app.save(existing);
            report.updated++;
          } else {
            // integrated or manual_integrated: refresh operator-controlled fields.
            var fields = origin === "manual_integrated" && existing.getString("source") === "manual" ? LIVE_FIELDS : OPERATOR_FIELDS.concat(LIVE_FIELDS);
            var overrides = existing.getStringSlice("manual_overrides");
            if (!Array.isArray(overrides)) overrides = [];
            var changed = false;
            fields.forEach(function (f) {
              if (overrides.indexOf(f) !== -1) return; // protected
              if (data[f] === undefined) return;
              var cur = existing.get(f);
              if (str(cur) !== str(data[f])) {
                existing.set(f, data[f]);
                changed = true;
              }
            });
            existing.set("ocpi_last_sync", nowIso);
            existing.set("ocpi_operator_id", conn.id);
            if (existing.getString("ocpi_sync_error") === "Removido na origem (última sincronização).") existing.set("deleted", false);
            existing.set("ocpi_sync_error", "");
            changed = true;
            app.save(existing);
            if (changed) report.updated++;
            else report.unchanged++;
          }
        }
      } catch (err) {
        report.errors++;
      }
    });

    // Mark integrated stations from this operator that were not seen as deleted.
    var opStations = app.findRecordsByFilter(
      "map_stations",
      "ocpi_operator_id = {:o} && origin != 'manual'",
      "", 0, 0,
      { o: conn.id },
    );
    opStations.forEach(function (s) {
      var lid = str(s.get("ocpi_location_id"));
      if (!custom && !report.errors && lid && !seenIds[lid] && !s.getBool("deleted")) {
        s.set("deleted", true);
        s.set("ocpi_sync_error", "Removido na origem (última sincronização).");
        app.save(s);
        report.removed++;
      }
    });

    conn.set("status", "connected");
    conn.set("last_sync", now);
    conn.set("last_error", "");
    conn.set("last_sync_summary", report);
    app.save(conn);
    return report;
  } catch (err) {
    conn.set("status", "error");
    conn.set("last_sync", now);
    conn.set("last_error", str(err));
    conn.set("last_sync_summary", report);
    app.save(conn);
    report.error = str(err);
    return report;
  }
}

module.exports = { syncConnection: syncConnection, normalizeLocation: normalizeLocation };
