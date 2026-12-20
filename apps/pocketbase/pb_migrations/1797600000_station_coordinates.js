migrate((app) => {
  const stations = app.findCollectionByNameOrId("map_stations");
  // Zero is valid on the equator and the prime meridian. The hook rejects (0,0).
  stations.fields.getByName("latitude").required = false;
  stations.fields.getByName("longitude").required = false;
  app.save(stations);
  app.db().newQuery("DROP INDEX IF EXISTS idx_map_ocpi_location").execute();
  app.db().newQuery("CREATE UNIQUE INDEX IF NOT EXISTS idx_station_operator_location ON map_stations (ocpi_operator_id, ocpi_location_id) WHERE ocpi_location_id != ''").execute();
}, (app) => {
  app.db().newQuery("DROP INDEX IF EXISTS idx_station_operator_location").execute();
  app.db().newQuery("CREATE UNIQUE INDEX IF NOT EXISTS idx_map_ocpi_location ON map_stations (ocpi_location_id) WHERE ocpi_location_id != ''").execute();
  const stations = app.findCollectionByNameOrId("map_stations");
  stations.fields.getByName("latitude").required = true;
  stations.fields.getByName("longitude").required = true;
  app.save(stations);
});
