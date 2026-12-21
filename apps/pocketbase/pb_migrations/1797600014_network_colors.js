// Correct the two original assignments, preserving custom colors.
function correctNetworkColors(app, reverse) {
  const networks = [
    { slug: 'isofen_mobi', name: 'Isofen Mobi', old: '#7c3aed', color: '#06b6d4' },
    { slug: 'yellotmob', name: 'YellotMob', old: '#06b6d4', color: '#7c3aed' },
  ];
  for (const network of networks) {
    const before = reverse ? network.color : network.old;
    const after = reverse ? network.old : network.color;
    const operator = app.findRecordsByFilter('station_operators', 'slug = {:slug}', '', 1, 0, network)[0];
    if (operator && operator.getString('color').toLowerCase() === before) {
      operator.set('color', after);
      app.save(operator);
    }
    for (const station of app.findRecordsByFilter(
      'map_stations', 'operator_name = {:name} && operator_color = {:color}', '', 0, 0,
      {name: network.name, color: before},
    )) {
      station.set('operator_color', after);
      app.save(station);
    }
  }
}
migrate(app => correctNetworkColors(app, false), app => correctNetworkColors(app, true));
