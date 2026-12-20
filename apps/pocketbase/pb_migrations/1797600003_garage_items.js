// Inventory and prices are only written by transactional ev actions.
migrate(app=>{
 const text=(name,max)=>({name,type:'text',max,required:true});
 const make=(name,fields,indexes)=>{
  const c=new Collection({name,type:'base',listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,fields,indexes});
  app.save(c);return c;
 };
 const catalog=make('garage_items',[text('name',60),text('kind',12),text('design',16),text('color',7),
  {name:'cost',type:'number',onlyInt:true,min:0},{name:'active',type:'bool'},{name:'version',type:'number',required:true}
 ],['CREATE UNIQUE INDEX garage_design ON garage_items(kind,design,color)']);
 make('garage_inventory',[
  {name:'user',type:'relation',collectionId:app.findCollectionByNameOrId('users').id,required:true,maxSelect:1},
  {name:'item',type:'relation',collectionId:catalog.id,required:true,maxSelect:1},
  {name:'paid',type:'number',onlyInt:true,min:0},{name:'equipped',type:'bool'},
  {name:'created',type:'autodate',onCreate:true}
 ],['CREATE UNIQUE INDEX garage_owned ON garage_inventory(user,item)']);
 // Previously previewed styles are drafts until the administrator sets a price.
 for(const [kind,design,color,name] of [
  ['light','solid','#70dcff','Glacial'],['light','solid','#ffab71','Cobre'],
  ['badge','shield','#c2ef32','Guardião'],['badge','leaf','#c2ef32','Energia limpa'],
  ['cover','horizon','#c2ef32','Horizonte'],['cover','orbit','#c2ef32','Órbita']]){
  const r=new Record(catalog);Object.entries({kind,design,color,name,version:1}).forEach(([k,v])=>r.set(k,v));app.save(r);
 }
},app=>{
 app.delete(app.findCollectionByNameOrId('garage_inventory'));
 app.delete(app.findCollectionByNameOrId('garage_items'));
});
