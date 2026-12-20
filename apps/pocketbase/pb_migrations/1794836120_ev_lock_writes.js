migrate((app)=>{
  ['units','chargers','drivers','segments','missions'].forEach(name=>{const c=app.findCollectionByNameOrId(name);c.createRule=null;c.updateRule=null;c.deleteRule=null;app.save(c);});
},()=>{});
