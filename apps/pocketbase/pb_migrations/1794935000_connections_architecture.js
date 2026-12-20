/// <reference path="../pb_data/types.d.ts" />
// Extends `ocpi_connections` so each operator connection can describe either an
// OCPI integration or a proprietary operator API, with the credentials and
// metadata each kind needs. Credentials are stored here (server-side only) and
// are never returned to the browser by the read route — the frontend only sees
// a sanitized status. The existing OCPI sync (pb_hooks/ocpi.js) keeps reading
// `base_url`, `token` and `version`, so it continues to work unchanged.
migrate(
  (app) => {
    let col;
    try {
      col = app.findCollectionByNameOrId("ocpi_connections");
    } catch (_) {
      // Nothing to extend — the base collection does not exist yet.
      return;
    }

    // --- Integration type: OCPI protocol vs. proprietary operator API. ---
    col.fields.add(
      new SelectField({
        name: "integration_type",
        maxSelect: 1,
        values: ["ocpi", "api"],
      }),
    );

    // --- Proprietary API auth ---
    col.fields.add(new TextField({ name: "auth_method", max: 60 })); // api_key | oauth2 | basic | bearer
    col.fields.add(new TextField({ name: "api_key", max: 500 }));
    col.fields.add(new TextField({ name: "client_id", max: 300 }));
    col.fields.add(new TextField({ name: "client_secret", max: 500 }));
    col.fields.add(new TextField({ name: "access_token", max: 1000 }));
    col.fields.add(new TextField({ name: "refresh_token", max: 1000 }));

    // --- OCPI party identification ---
    col.fields.add(new TextField({ name: "party_id", max: 60 }));
    col.fields.add(new TextField({ name: "country_code", max: 10 }));

    // --- Supported modules / resources (OCPI modules or API capabilities). ---
    col.fields.add(new JSONField({ name: "modules", maxSize: 20000 }));

    // --- Recent sync history entries (newest first), capped by the sync service. ---
    col.fields.add(new JSONField({ name: "sync_history", maxSize: 20000 }));

    app.save(col);

    // Backfill existing connections as OCPI (their original shape).
    try {
      const existing = app.findRecordsByFilter("ocpi_connections", `id != ""`);
      for (const r of existing) {
        if (!r.getString("integration_type")) {
          r.set("integration_type", "ocpi");
          app.save(r);
        }
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId("ocpi_connections");
      [
        "integration_type",
        "auth_method",
        "api_key",
        "client_id",
        "client_secret",
        "access_token",
        "refresh_token",
        "party_id",
        "country_code",
        "modules",
        "sync_history",
      ].forEach((n) => {
        try {
          col.fields.removeByName(n);
        } catch (_) {}
      });
      app.save(col);
    } catch (_) {}
  },
);
