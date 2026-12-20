migrate(app=>{
 const c=app.findCollectionByNameOrId('redemptions');
 c.fields.add(new TextField({name:'station_id',max:15}));
 c.fields.add(new TextField({name:'offer_place',max:1500}));
 c.fields.add(new TextField({name:'offer_terms',max:800}));
 app.save(c);
},app=>{
 const c=app.findCollectionByNameOrId('redemptions');
 for(const field of ['station_id','offer_place','offer_terms'])c.fields.removeByName(field);
 app.save(c);
});
