/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.fields.add(new BoolField({ name: 'public_profile' }));
    users.fields.add(new TextField({ name: 'city', max: 120 }));
    users.fields.add(new TextField({ name: 'state', max: 60 }));
    app.save(users);

    // Existing drivers default to a public ranking profile; they may opt out.
    const existing = app.findRecordsByFilter('users', 'id != ""', '', 0, 0, {});
    existing.forEach((u) => {
      u.set('public_profile', true);
      app.save(u);
    });
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    ['public_profile', 'city', 'state'].forEach((n) => users.fields.removeByName(n));
    app.save(users);
  },
);
