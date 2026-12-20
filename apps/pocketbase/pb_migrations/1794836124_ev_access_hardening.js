migrate((app)=>{
  const tenant="@request.auth.role = 'admin' || (@request.auth.role = 'operator' && company = @request.auth.company && company.status = 'active')";
  const drivers="@request.auth.role = 'driver' && @request.auth.id != ''";
  const reads={
    campaigns:tenant+" || ("+drivers+" && status = 'active' && company.status = 'active')",
    coupons:tenant+" || ("+drivers+" && status = 'active' && campaign.status = 'active' && company.status = 'active')",
    rewards:tenant+" || ("+drivers+" && status = 'active' && (program.scope = 'general' || company.status = 'active'))",
    missions:tenant+" || ("+drivers+" && status = 'active' && company.status = 'active')"
  };
  Object.keys(reads).forEach(name=>{const c=app.findCollectionByNameOrId(name);c.listRule=reads[name];c.viewRule=reads[name];app.save(c);});
},()=>{});
