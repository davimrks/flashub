/// <reference path="../pb_data/types.d.ts" />
// Price change audit trail for charging stations. Written by the
// station_price_log admin action (server-side, bypasses rules), read by the
// admin panel. Supports the manual vs. automatic (future OCPI) price model.
migrate(
  (app) => {
    const stations = app.findCollectionByNameOrId("map_stations");
    const operators = app.findCollectionByNameOrId("station_operators");
    const users = app.findCollectionByNameOrId("users");
    const collection = new Collection({
      type: "base",
      name: "station_price_history",
      listRule: "@request.auth.role = 'admin'",
      viewRule: "@request.auth.role = 'admin'",
      createRule: null,
      updateRule: null,
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: "station",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: stations.id,
          cascadeDelete: true,
        },
        { name: "operator", type: "relation", maxSelect: 1, collectionId: operators.id, cascadeDelete: false },
        { name: "price_per_kwh", type: "number", min: 0 },
        { name: "parking_fee", type: "text", max: 200 },
        { name: "activation_fee", type: "text", max: 200 },
        { name: "other_fees", type: "text", max: 400 },
        {
          name: "source",
          type: "select",
          maxSelect: 1,
          values: ["manual", "automatic"],
        },
        { name: "notes", type: "text", max: 1000 },
        { name: "changed_by", type: "relation", maxSelect: 1, collectionId: users.id, cascadeDelete: false },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE INDEX idx_price_history_station ON station_price_history (station, created)"],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("station_price_history");
    app.delete(collection);
  },
);
