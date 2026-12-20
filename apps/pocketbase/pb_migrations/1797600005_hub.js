migrate(app=>{
 const t=(name,max=100)=>({type:'text',name,max,required:true});
 const rel=(name,c)=>({type:'relation',name,required:true,maxSelect:1,collectionId:app.findCollectionByNameOrId(c).id});
 const make=(name,fields,indexes=[])=>app.save(new Collection({type:'base',name,fields,indexes,listRule:null,viewRule:null,updateRule:null,createRule:null,deleteRule:null}));
 make('hub_merchants',[rel('station','map_stations'),t('name'),t('address',200),{name:'active',type:'bool'}],['CREATE UNIQUE INDEX merchant_at ON hub_merchants(station,name COLLATE NOCASE)']);
 make('hub_vehicles',[rel('owner','users'),t('brand',40),t('model',60),t('body',20),t('color',7)],['CREATE UNIQUE INDEX vehicle_owner ON hub_vehicles(owner)']);
 make('hub_offers',[rel('reward','rewards'),rel('merchant','hub_merchants'),t('terms',800),t('until',10),t('theme',16),{name:'photo',type:'text',max:180000}],['CREATE UNIQUE INDEX hub_reward ON hub_offers(reward)']);
 const rewards=app.findCollectionByNameOrId('rewards');
 rewards.fields.add(new TextField({name:'station_id',max:15}));
 app.save(rewards);
},app=>{
 const rewards=app.findCollectionByNameOrId('rewards');
 rewards.fields.removeByName('station_id');app.save(rewards);
 for(const name of ['hub_offers','hub_merchants','hub_vehicles'])app.delete(app.findCollectionByNameOrId(name));
});
