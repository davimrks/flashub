migrate(app => {
  const companies = app.findCollectionByNameOrId('companies');
  companies.fields.add(new RelationField({
    name: 'station_operator',
    collectionId: app.findCollectionByNameOrId('station_operators').id,
    maxSelect: 1,
    cascadeDelete: false,
  }));
  app.save(companies);
}, app => {
  const companies = app.findCollectionByNameOrId('companies');
  companies.fields.removeByName('station_operator');
  app.save(companies);
});
