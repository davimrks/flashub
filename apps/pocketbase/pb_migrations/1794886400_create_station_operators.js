/// <reference path="../pb_data/types.d.ts" />
// Station operators with uploadable logos — the map markers use these logos.
// Public read so the map (anonymous visitors) can load operator logos.
migrate(
  (app) => {
    const collection = new Collection({
      type: "base",
      name: "station_operators",
      listRule: "",
      viewRule: "",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "name", type: "text", required: true, max: 200 },
        { name: "slug", type: "text", max: 200 },
        {
          name: "logo",
          type: "file",
          maxSelect: 1,
          maxSize: 3145728,
          mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/svg+xml"],
        },
        { name: "color", type: "text", max: 32 },
        { name: "website", type: "url" },
        { name: "phone", type: "text", max: 60 },
        { name: "description", type: "text", max: 1000 },
        {
          name: "status",
          type: "select",
          maxSelect: 1,
          values: ["active", "inactive"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_station_operator_slug ON station_operators (slug) WHERE slug != ''",
      ],
    });
    app.save(collection);

    // Seed the known Brazilian operators so the map has brand colours from the
    // start; the admin uploads the real logo files afterwards.
    const seedId = (key) => $security.sha256("station_operator:" + key).substring(0, 15);
    const ops = [
      { key: "tupi", name: "Tupi", color: "#e11d2a" },
      { key: "turbo_station", name: "Turbo Station", color: "#16a34a" },
      { key: "yellotmob", name: "YellotMob", color: "#06b6d4" },
      { key: "isofen_mobi", name: "Isofen Mobi", color: "#7c3aed" },
      { key: "shell_recharge", name: "Shell Recharge", color: "#facc15" },
    ];
    for (const o of ops) {
      const id = seedId(o.key);
      const existing = app.findRecordsByFilter("station_operators", `id = "${id}"`);
      if (existing.length > 0) continue;
      const rec = new Record(collection, { id, name: o.name, slug: o.key, color: o.color, status: "active" });
      app.save(rec);
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("station_operators");
    app.delete(collection);
  },
);
