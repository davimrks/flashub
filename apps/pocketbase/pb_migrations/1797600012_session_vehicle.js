// The source of a prize entry must survive later edits in the garage.
migrate(app => {
  const sessions = app.findCollectionByNameOrId('sessions');
  sessions.fields.add(new TextField({ name: 'rank_vehicle', max: 120, hidden: true }));
  app.save(sessions);
}, app => {
  const sessions = app.findCollectionByNameOrId('sessions');
  sessions.fields.removeByName('rank_vehicle');
  app.save(sessions);
});
