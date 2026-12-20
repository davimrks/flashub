migrate((app)=>{const c=app.findCollectionByNameOrId('companies');c.createRule=null;c.updateRule=null;c.deleteRule=null;app.save(c);},()=>{});
