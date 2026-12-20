/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const companies = app.findCollectionByNameOrId("companies");

    const collection = new Collection({
      type: "base",
      name: "map_stations",
      // Public national catalog of charging stations — the map is explicitly public.
      listRule: "",
      viewRule: "",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "name", type: "text", required: true, max: 300 },
        { name: "operator_name", type: "text", max: 200 },
        { name: "operator_color", type: "text", max: 32 },
        {
          name: "operator",
          type: "relation",
          required: false,
          maxSelect: 1,
          collectionId: companies.id,
          cascadeDelete: false,
        },
        { name: "address", type: "text", max: 400 },
        { name: "city", type: "text", max: 120 },
        { name: "state", type: "text", max: 60 },
        { name: "country", type: "text", max: 60 },
        { name: "latitude", type: "number", required: true },
        { name: "longitude", type: "number", required: true },
        { name: "power_kw", type: "number" },
        { name: "connector", type: "text", max: 400 },
        {
          name: "technology",
          type: "select",
          maxSelect: 1,
          values: ["AC", "DC", "AC/DC"],
        },
        { name: "num_chargers", type: "number" },
        { name: "available", type: "number" },
        { name: "occupied", type: "number" },
        { name: "price_per_kwh", type: "number" },
        { name: "other_fees", type: "text", max: 400 },
        {
          name: "status",
          type: "select",
          maxSelect: 1,
          values: ["available", "occupied", "offline", "unknown"],
        },
        { name: "hours", type: "text", max: 300 },
        { name: "source", type: "text", max: 60 },
        { name: "source_id", type: "text", max: 120 },
        {
          name: "reliability",
          type: "select",
          maxSelect: 1,
          values: ["confirmed", "pending"],
        },
        { name: "sponsored", type: "bool" },
        { name: "featured", type: "bool" },
        { name: "website", type: "url" },
        { name: "last_updated", type: "date" },
        {
          name: "photos",
          type: "file",
          maxSelect: 8,
          maxSize: 5242880,
          mimeTypes: ["image/jpeg", "image/png", "image/webp"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    });
    app.save(collection);

    // Index for deduplication and bounding-box lookups.
    try {
      app.db().newQuery(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_map_source_id ON map_stations (source_id) WHERE source_id != ''"
      ).execute();
    } catch (_) {}
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("map_stations");
    app.delete(collection);
  },
);
