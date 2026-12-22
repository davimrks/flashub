migrate(app => {
  const users = app.findCollectionByNameOrId('users');
  users.fields.getByName('role').values = ['driver', 'operator', 'admin', 'merchant'];
  app.save(users);

  const relation = (name, collection) => ({type:'relation', name, collectionId:app.findCollectionByNameOrId(collection).id, maxSelect:1, required:true});
  app.save(new Collection({
    type:'base', name:'hub_merchant_staff',
    fields:[relation('merchant','hub_merchants'),relation('user','users'),{type:'bool',name:'active'}],
    indexes:['CREATE UNIQUE INDEX merchant_user ON hub_merchant_staff(merchant,user)'],
  }));
  const offers = app.findCollectionByNameOrId('hub_offers');
  offers.fields.add(new BoolField({name:'settle'}));
  app.save(offers);
  const receipts = app.findCollectionByNameOrId('redemptions');
  for (const [name,max] of [['merchant_id',15],['offer_until',10],['offer_financier',200],['settlement',16]]) {
    receipts.fields.add(new TextField({name,max}));
  }
  receipts.fields.add(new BoolField({name:'offer_settle'}));
  receipts.indexes.push('CREATE INDEX redemption_merchant_code ON redemptions(merchant_id,code)');
  app.save(receipts);

  // Legacy receipts have a frozen station and an immutable reward-to-shop relation.
  for (const offer of app.findAllRecords('hub_offers')) {
    const reward = app.findRecordById('rewards',offer.getString('reward'));
    const shop = app.findRecordById('hub_merchants',offer.getString('merchant'));
    if (shop.getString('station') !== reward.getString('station_id')) continue;
    for (const receipt of app.findRecordsByFilter('redemptions','reward={:r} && station_id={:s}','',0,0,{r:reward.id,s:shop.getString('station')})) {
      receipt.set('merchant_id',shop.id);
      receipt.set('offer_until',offer.getString('until'));
      receipt.set('offer_financier',reward.getString('financier'));
      app.save(receipt);
    }
  }
}, () => {
  throw new Error('Restaure o backup anterior para desfazer a migração de acessos e conciliação.');
});
