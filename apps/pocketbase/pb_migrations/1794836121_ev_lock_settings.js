migrate((app)=>{const c=app.findCollectionByNameOrId('settings');c.createRule=null;c.updateRule=null;c.deleteRule=null;app.save(c);},()=>{});
