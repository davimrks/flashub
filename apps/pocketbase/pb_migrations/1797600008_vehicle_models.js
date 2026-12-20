migrate(app=>{
 const admin="@request.auth.role = 'admin'",auth="@request.auth.id != ''";
 app.save(new Collection({name:'vehicle_models',type:'base',listRule:auth,viewRule:auth,createRule:admin,updateRule:admin,deleteRule:admin,fields:[
  {name:'model_key',type:'text',required:true,max:120},
  {name:'paint',type:'text',max:160},
  {name:'yaw',type:'number',min:-180,max:180},
  {name:'asset',type:'file',maxSelect:1,maxSize:12000000,required:true,protected:true},
 ],indexes:['CREATE UNIQUE INDEX vehicle_model_key ON vehicle_models(model_key)']}));
},app=>app.delete(app.findCollectionByNameOrId('vehicle_models')));
