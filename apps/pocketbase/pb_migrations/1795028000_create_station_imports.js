/// <reference path="../pb_data/types.d.ts" />
// Import history for mass station uploads. Each record captures one CSV import
// attempt: who ran it, the file name, how many rows were imported, skipped as
// duplicates, rejected with errors, and a JSON summary of the per-row outcomes.
// Written by the `station_import` admin action (server-side, bypasses rules);
// read by the admin panel. Supports the mass-cadastre workflow and auditability.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const collection = new Collection({
      type: "base",
      name: "station_imports",
      listRule: "@request.auth.role = 'admin'",
      viewRule: "@request.auth.role = 'admin'",
      createRule: null,
      updateRule: null,
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: "filename", type: "text", max: 200 },
        { name: "status", type: "select", maxSelect: 1, values: ["pending", "completed", "failed"], required: true },
        { name: "total", type: "number" },
        { name: "imported", type: "number" },
        { name: "duplicates", type: "number" },
        { name: "errors", type: "number" },
        { name: "summary", type: "json", maxSize: 20000 },
        {
          name: "actor",
          type: "relation",
          maxSelect: 1,
          collectionId: users.id,
          cascadeDelete: false,
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE INDEX idx_station_imports_created ON station_imports (created DESC)"],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("station_imports");
    app.delete(collection);
  },
);
