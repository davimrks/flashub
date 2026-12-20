migrate((app) => {
  const stations = app.findCollectionByNameOrId("map_stations");
  stations.fields.add(new JSONField({ name: "charger_powers", maxSize: 50000 }));
  app.save(stations);
}, (app) => {
  const stations = app.findCollectionByNameOrId("map_stations");
  stations.fields.removeByName("charger_powers");
  app.save(stations);
});
