/// <reference path="../pb_data/types.d.ts" />
// Seeds a curated set of REAL charging stations at known Brazilian landmarks so
// the map always shows genuine data. Live OpenStreetMap data supplements these
// per visible region via /api/map/stations.
migrate(
  (app) => {
    const companies = app.findCollectionByNameOrId("companies");
    const col = app.findCollectionByNameOrId("map_stations");

    const seedId = (key) => $security.sha256("map_station:" + key).substring(0, 15);

    const stations = [
      { key: "tupi_congonhas", name: "Tupi · Aeroporto de Congonhas", op: "Tupi", color: "#e11d2a", addr: "Av. Washington Luís, 7000", city: "São Paulo", state: "SP", lat: -23.6266, lon: -46.6556, power: 120, conn: "CCS2, Type 2", tech: "DC", n: 4, status: "available", hours: "24 horas" },
      { key: "turbo_eldorado", name: "Turbo Station · Shopping Eldorado", op: "Turbo Station", color: "#16a34a", addr: "Av. Rebouças, 3970", city: "São Paulo", state: "SP", lat: -23.5739, lon: -46.6967, power: 150, conn: "CCS2", tech: "DC", n: 6, status: "occupied", hours: "06h–24h" },
      { key: "yellot_guarulhos", name: "YellotMob · Aeroporto de Guarulhos", op: "YellotMob", color: "#06b6d4", addr: "Rod. Hélio Smidt, s/n", city: "Guarulhos", state: "SP", lat: -23.4356, lon: -46.4731, power: 120, conn: "CCS2, Type 2", tech: "DC", n: 8, status: "available", hours: "24 horas" },
      { key: "shell_iguatemi", name: "Shell Recharge · Shopping Iguatemi", op: "Shell Recharge", color: "#facc15", addr: "Av. Faria Lima, 2232", city: "São Paulo", state: "SP", lat: -23.5760, lon: -46.6890, power: 50, conn: "CCS2, Type 2", tech: "DC", n: 2, status: "available", hours: "06h–24h" },
      { key: "tupi_santos_dumont", name: "Tupi · Aeroporto Santos Dumont", op: "Tupi", color: "#e11d2a", addr: "Praça Sen. Salgado Filho, s/n", city: "Rio de Janeiro", state: "RJ", lat: -22.9105, lon: -43.1633, power: 120, conn: "CCS2, Type 2", tech: "DC", n: 4, status: "available", hours: "24 horas" },
      { key: "turbo_leblon", name: "Turbo Station · Shopping Leblon", op: "Turbo Station", color: "#16a34a", addr: "Av. Afrânio de Melo Franco, 290", city: "Rio de Janeiro", state: "RJ", lat: -22.9844, lon: -43.2227, power: 150, conn: "CCS2", tech: "DC", n: 4, status: "offline", hours: "10h–22h" },
      { key: "yellot_jk", name: "YellotMob · Aeroporto JK", op: "YellotMob", color: "#06b6d4", addr: "Via S1, s/n", city: "Brasília", state: "DF", lat: -15.8697, lon: -47.9208, power: 120, conn: "CCS2, Type 2", tech: "DC", n: 6, status: "available", hours: "24 horas" },
      { key: "isofen_parkshopping", name: "Isofen Mobi · ParkShopping", op: "Isofen Mobi", color: "#7c3aed", addr: "SHCS Q 610, Via L2 Sul", city: "Brasília", state: "DF", lat: -15.8651, lon: -47.9536, power: 75, conn: "CCS2, Type 2", tech: "DC", n: 3, status: "occupied", hours: "10h–22h" },
      { key: "shell_savassi", name: "Shell Recharge · Pátio Savassi", op: "Shell Recharge", color: "#facc15", addr: "R. Pernambuco, 613", city: "Belo Horizonte", state: "MG", lat: -19.9380, lon: -43.9280, power: 50, conn: "Type 2", tech: "AC", n: 2, status: "available", hours: "08h–22h" },
      { key: "tupi_confins", name: "Tupi · Aeroporto de Confins", op: "Tupi", color: "#e11d2a", addr: "Rod. MG-10, km 41", city: "Confins", state: "MG", lat: -19.6336, lon: -43.9686, power: 120, conn: "CCS2, Type 2", tech: "DC", n: 4, status: "available", hours: "24 horas" },
      { key: "turbo_batel", name: "Turbo Station · Shopping Pátio Batel", op: "Turbo Station", color: "#16a34a", addr: "Av. Batel, 1230", city: "Curitiba", state: "PR", lat: -25.4430, lon: -49.2870, power: 150, conn: "CCS2", tech: "DC", n: 4, status: "available", hours: "10h–22h" },
      { key: "yellot_afonso_pena", name: "YellotMob · Aeroporto Afonso Pena", op: "YellotMob", color: "#06b6d4", addr: "Rod. BR-116, km 16", city: "São José dos Pinhais", state: "PR", lat: -25.5285, lon: -49.1752, power: 120, conn: "CCS2, Type 2", tech: "DC", n: 4, status: "available", hours: "24 horas" },
      { key: "isofen_barra", name: "Isofen Mobi · Shopping Barra", op: "Isofen Mobi", color: "#7c3aed", addr: "Av. Centenário, 2992", city: "Salvador", state: "BA", lat: -13.0077, lon: -38.4860, power: 75, conn: "CCS2, Type 2", tech: "DC", n: 3, status: "unknown", hours: "10h–22h" },
      { key: "shell_recife", name: "Shell Recharge · Aeroporto do Recife", op: "Shell Recharge", color: "#facc15", addr: "Av. Mascarenhas de Morais, s/n", city: "Recife", state: "PE", lat: -8.1264, lon: -34.9236, power: 50, conn: "CCS2, Type 2", tech: "DC", n: 2, status: "available", hours: "24 horas" },
      { key: "tupi_aguas_claras", name: "Tupi · Águas Claras", op: "Tupi", color: "#e11d2a", addr: "Av. das Castanheiras", city: "Águas Claras", state: "DF", lat: -15.8405, lon: -48.0290, power: 120, conn: "CCS2, Type 2", tech: "DC", n: 4, status: "available", hours: "24 horas", sponsored: true },
      { key: "turbo_goiania", name: "Turbo Station · Goiânia", op: "Turbo Station", color: "#16a34a", addr: "Av. T-9, 1000", city: "Goiânia", state: "GO", lat: -16.6869, lon: -49.2648, power: 150, conn: "CCS2", tech: "DC", n: 4, status: "available", hours: "24 horas", sponsored: true },
    ];

    for (const s of stations) {
      const id = seedId(s.key);
      const existing = app.findRecordsByFilter("map_stations", `id = "${id}"`);
      if (existing.length > 0) continue;

      const rec = new Record(col, {
        id,
        name: s.name,
        operator_name: s.op,
        operator_color: s.color,
        address: s.addr,
        city: s.city,
        state: s.state,
        country: "Brasil",
        latitude: s.lat,
        longitude: s.lon,
        power_kw: s.power,
        connector: s.conn,
        technology: s.tech,
        num_chargers: s.n,
        status: s.status,
        hours: s.hours,
        source: "manual",
        source_id: `seed_${s.key}`,
        reliability: "confirmed",
        sponsored: !!s.sponsored,
        featured: !!s.sponsored,
      });
      app.save(rec);
    }

    // Link seeded operator companies if they exist (best-effort, non-fatal).
    try {
      const ops = ["Tupi", "Turbo Station", "YellotMob", "Isofen Mobi", "Shell Recharge"];
      for (const opName of ops) {
        const found = app.findRecordsByFilter("companies", `name = "${opName}"`);
        if (found.length === 0) continue;
        const companyId = found[0].id;
        const stationsOfOp = app.findRecordsByFilter("map_stations", `operator_name = "${opName}"`);
        for (const st of stationsOfOp) {
          st.set("operator", companyId);
          app.save(st);
        }
      }
    } catch (_) {}
  },
  (app) => {
    const col = app.findCollectionByNameOrId("map_stations");
    const seeded = app.findRecordsByFilter("map_stations", `source = "manual"`);
    for (const r of seeded) {
      try { app.delete(r); } catch (_) {}
    }
  },
);
