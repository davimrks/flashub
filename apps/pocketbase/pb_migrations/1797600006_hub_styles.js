// Starter collection. Never replace prices or activation set by the administrator.
migrate(app=>{
 const catalog=app.findCollectionByNameOrId('garage_items');
 for(const [kind,design,color,name] of [
  ['badge','flame','#ffac58','Faísca inicial'],['cover','wave','#72ceff','Onda elétrica'],['light','solid','#b298ff','Noite polar']
 ]){
  if(app.findRecordsByFilter('garage_items','kind={:kind} && design={:design} && color={:color}','',1,0,{kind,design,color}).length)continue;
  const r=new Record(catalog);
  Object.entries({kind,design,color,name,active:true,version:1,cost:0}).forEach(([k,v])=>r.set(k,v));app.save(r);
 }
},()=>{/* Preserve all granted items. */});
