migrate((app)=>{
  const indexes={drivers:['CREATE INDEX idx_driver_company_user ON drivers (company,user)'],sessions:['CREATE INDEX idx_sessions_company_occurred ON sessions (company,occurred)'],campaigns:['CREATE INDEX idx_campaigns_company_status ON campaigns (company,status)'],points:['CREATE INDEX idx_points_wallet_created ON points (wallet,created)'],audit_logs:['CREATE INDEX idx_audit_company_created ON audit_logs (company,created)']};
  Object.keys(indexes).forEach(name=>{const c=app.findCollectionByNameOrId(name);indexes[name].forEach(i=>c.indexes.push(i));app.save(c);});
},()=>{});
