// Accessible only through the validated ev actions.
migrate(app => {
 app.save(new Collection({
  type:'base',name:'ranking_prizes',
  listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
  fields:[
   {name:'rules',type:'text',max:12000,required:true},
   {name:'published',type:'bool'},
   {name:'version',type:'number',required:true}
  ]
 }));
},app=>app.delete(app.findCollectionByNameOrId('ranking_prizes')));
