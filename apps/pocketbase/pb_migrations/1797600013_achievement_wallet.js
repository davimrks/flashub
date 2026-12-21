// Only update stock thresholds with their original bonus. Never replay points.
function adjustBonuses(app, reverse) {
  const defaults = {
    charges: {1:10, 10:25, 100:50, 1000:100, 5000:250},
    energy: {100:10, 1000:25, 10000:50, 100000:100, 500000:150, 1000000:250},
    explorer: {3:10, 5:15, 10:25, 20:50, 35:75, 50:100},
  };
  for (const medal of app.findRecordsByFilter('achievements', 'id != ""', '', 0, 0)) {
    const category = defaults[medal.getString('category')];
    const base = category && category[medal.getInt('threshold')];
    if (!base || medal.getInt('points_reward') !== base * (reverse ? 3 : 1)) continue;
    medal.set('points_reward', base * (reverse ? 1 : 3));
    app.save(medal);
  }
}

migrate(app => adjustBonuses(app, false), app => adjustBonuses(app, true));
