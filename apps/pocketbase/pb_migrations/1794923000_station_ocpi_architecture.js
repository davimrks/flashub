/// <reference path="../pb_data/types.d.ts" />
// Centralized station base architecture: origin tracking (manual / integrated /
// manual_integrated), OCPI identifiers, soft delete, manual-override protection
// and sync metadata. Also provisions the `ocpi_connections` collection that holds
// operator OCPI endpoint configs consumed by the sync service (pb_hooks/ocpi.js).
migrate(
  (app) => {
    const stations = app.findCollectionByNameOrId("map_stations");

    // --- Origin classification ---
    stations.fields.add(
      new SelectField({
        name: "origin",
        maxSelect: 1,
        values: ["manual", "integrated", "manual_integrated"],
      }),
    );

    // --- OCPI identifiers (dedup + traceability) ---
    stations.fields.add(new TextField({ name: "ocpi_operator_id", max: 120 }));
    stations.fields.add(new TextField({ name: "ocpi_location_id", max: 200 }));
    stations.fields.add(new TextField({ name: "ocpi_evse_uid", max: 200 }));

    // --- Sync metadata ---
    stations.fields.add(new DateField({ name: "ocpi_last_sync" }));
    stations.fields.add(new TextField({ name: "ocpi_sync_error", max: 1000 }));

    // --- Soft delete (preserves history + traceability) ---
    stations.fields.add(new BoolField({ name: "deleted" }));

    // --- Manual overrides: field names an admin edited on an integrated station.
    //     The OCPI sync skips these fields so manual edits survive re-syncs. ---
    stations.fields.add(new JSONField({ name: "manual_overrides", maxSize: 20000 }));

    app.save(stations);

    // Unique OCPI location id (partial — only when set) to prevent duplicates.
    try {
      app
        .db()
        .newQuery(
          "CREATE UNIQUE INDEX IF NOT EXISTS idx_map_ocpi_location ON map_stations (ocpi_location_id) WHERE ocpi_location_id != ''",
        )
        .execute();
    } catch (_) {}

    // Backfill existing records: manual origin, not deleted.
    const existing = app.findRecordsByFilter("map_stations", `id != ""`);
    for (const r of existing) {
      let changed = false;
      if (!r.getString("origin")) {
        r.set("origin", "manual");
        changed = true;
      }
      if (!r.getBool("deleted")) {
        // getBool is false when unset, but ensure the value is explicitly stored.
        r.set("deleted", false);
        changed = true;
      }
      if (changed) app.save(r);
    }

    // --- OCPI connections collection (operator endpoint configs) ---
    let ocpiCol;
    try {
      ocpiCol = app.findCollectionByNameOrId("ocpi_connections");
    } catch (_) {
      ocpiCol = new Collection({
        type: "base",
        name: "ocpi_connections",
        listRule: "@request.auth.role = 'admin'",
        viewRule: "@request.auth.role = 'admin'",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          { name: "name", type: "text", required: true, max: 200 },
          { name: "provider", type: "text", max: 200 },
          { name: "base_url", type: "url" },
          { name: "token", type: "text", max: 500 },
          {
            name: "version",
            type: "select",
            maxSelect: 1,
            values: ["2.1.1", "2.2", "2.2.1"],
          },
          {
            name: "status",
            type: "select",
            maxSelect: 1,
            values: ["not_configured", "connected", "error", "disabled"],
          },
          { name: "auto_sync", type: "bool" },
          { name: "last_sync", type: "date" },
          { name: "last_error", type: "text", max: 1000 },
          { name: "last_sync_summary", type: "json", maxSize: 20000 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: [],
      });
      app.save(ocpiCol);
    }
  },
  (app) => {
    const stations = app.findCollectionByNameOrId("map_stations");
    [
      "origin",
      "ocpi_operator_id",
      "ocpi_location_id",
      "ocpi_evse_uid",
      "ocpi_last_sync",
      "ocpi_sync_error",
      "deleted",
      "manual_overrides",
    ].forEach((n) => {
      try {
        stations.fields.removeByName(n);
      } catch (_) {}
    });
    app.save(stations);

    try {
      app
        .db()
        .newQuery("DROP INDEX IF EXISTS idx_map_ocpi_location")
        .execute();
    } catch (_) {}

    try {
      const ocpiCol = app.findCollectionByNameOrId("ocpi_connections");
      app.delete(ocpiCol);
    } catch (_) {}
  },
);
