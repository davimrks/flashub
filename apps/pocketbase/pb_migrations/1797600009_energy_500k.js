migrate(app=>{
 const rows=app.findRecordsByFilter('achievements','category="energy"','-level',0,0);
 if(rows.some(r=>r.getFloat('threshold')===500000))return;
 const next=rows.filter(r=>r.getFloat('threshold')>500000).pop();
 const level=next?next.getInt('level'):(rows[0]?.getInt('level')||0)+1;
 for(const r of rows){
  if(r.getInt('level')>=level){r.set('level',r.getInt('level')+1);app.save(r)}
 }
 const record=new Record(app.findCollectionByNameOrId('achievements'));
 record.id='energy500kflash';
 const fields={category:'energy',level,threshold:500000,name:'Gigante da Energia',description:'Acumule 500.000 kWh em recargas confirmadas.',points_reward:150,status:'active'};
 for(const k of Object.keys(fields))record.set(k,fields[k]);
 app.save(record);
},app=>{
 const record=app.findRecordsByFilter('achievements','id="energy500kflash"','',1,0)[0];
 if(!record)return;
 if(app.findRecordsByFilter('user_achievements','achievement={:id}','',1,0,{id:record.id}).length)throw Error('Preserve as conquistas já concedidas.');
 const level=record.getInt('level');app.delete(record);
 for(const r of app.findRecordsByFilter('achievements','category="energy" && level>{:l}','level',0,0,{l:level})){
  r.set('level',r.getInt('level')-1);app.save(r)
 }
});
