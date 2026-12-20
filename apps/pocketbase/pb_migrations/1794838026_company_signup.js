/// <reference path="../pb_data/types.d.ts" />

// Adiciona o status "pending" às empresas, permitindo o fluxo de
// cadastro público de operador com aprovação pela administração.
migrate(
  (app) => {
    const c = app.findCollectionByNameOrId('companies');
    const status = c.fields.getByName('status');
    if (status) {
      status.values = ['active', 'suspended', 'pending'];
    }
    app.save(c);
  },
  () => {},
);
