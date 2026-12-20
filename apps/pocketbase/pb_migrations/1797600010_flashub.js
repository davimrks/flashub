migrate(app=>{
  const rows=app.findRecordsByFilter('programs','scope="general"','',0,0);
  for(const row of rows){
    if(['EV Intelligence Rewards','FlashMob Rewards','Flash Hub Rewards'].includes(row.getString('name'))){
      row.set('name','Flashub Rewards');
      app.save(row);
    }
  }
},()=>{});
