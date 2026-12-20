/// <reference path="../pb_data/types.d.ts" />
// Extends map_stations with the full admin-managed station model: operator
// relation (for logo markers), connector breakdown, commercial fees, price
// provenance, maintenance status and publication flag. Links existing seeded
// stations to the new station_operators records by name.
migrate(
  (app) => {
    const operators = app.findCollectionByNameOrId("station_operators");
    const col = app.findCollectionByNameOrId("map_stations");

    col.fields.add(
      new RelationField({
        name: "station_operator",
        maxSelect: 1,
        collectionId: operators.id,
        cascadeDelete: false,
      }),
    );
    col.fields.add(new TextField({ name: "cep", max: 20 }));
    col.fields.add(new TextField({ name: "description", max: 2000 }));
    col.fields.add(new TextField({ name: "phone", max: 60 }));
    col.fields.add(new NumberField({ name: "individual_power", min: 0 }));
    col.fields.add(new NumberField({ name: "num_connectors", min: 0 }));
    col.fields.add(new NumberField({ name: "available_connectors", min: 0 }));
    col.fields.add(new NumberField({ name: "occupied_connectors", min: 0 }));
    col.fields.add(new NumberField({ name: "unavailable_connectors", min: 0 }));
    col.fields.add(new TextField({ name: "parking_fee", max: 200 }));
    col.fields.add(new TextField({ name: "activation_fee", max: 200 }));
    col.fields.add(new TextField({ name: "currency", max: 10 }));
    col.fields.add(new BoolField({ name: "is_free" }));
    col.fields.add(
      new SelectField({ name: "price_source", maxSelect: 1, values: ["manual", "automatic"] }),
    );
    col.fields.add(new DateField({ name: "price_updated" }));
    col.fields.add(new TextField({ name: "price_notes", max: 1000 }));
    col.fields.add(new TextField({ name: "observations", max: 2000 }));
    col.fields.add(new URLField({ name: "navigation_url" }));
    col.fields.add(new BoolField({ name: "published" }));

    // Add "maintenance" to the status options (data preserved).
    const statusField = col.fields.getByName("status");
    if (statusField) {
      statusField.values = ["available", "occupied", "offline", "maintenance", "unknown"];
    }

    app.save(col);

    // Link existing seeded manual stations to operators by operator_name.
    const ops = app.findRecordsByFilter("station_operators", `id != ""`);
    const byName = {};
    ops.forEach((o) => { byName[o.getString("name")] = o.id; });
    const stations = app.findRecordsByFilter("map_stations", `source = "manual"`);
    for (const s of stations) {
      const opName = s.getString("operator_name");
      if (byName[opName] && !s.getString("station_operator")) {
        s.set("station_operator", byName[opName]);
        if (!s.getBool("published")) s.set("published", true);
        app.save(s);
      }
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId("map_stations");
    [
      "station_operator", "cep", "description", "phone", "individual_power",
      "num_connectors", "available_connectors", "occupied_connectors",
      "unavailable_connectors", "parking_fee", "activation_fee", "currency",
      "is_free", "price_source", "price_updated", "price_notes", "observations",
      "navigation_url", "published",
    ].forEach((n) => {
      try { col.fields.removeByName(n); } catch (_) {}
    });
    const statusField = col.fields.getByName("status");
    if (statusField) {
      statusField.values = ["available", "occupied", "offline", "unknown"];
    }
    app.save(col);
  },
);
