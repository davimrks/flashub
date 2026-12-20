/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    const admin = "@request.auth.role = 'admin'";

    // Achievement definitions — public read, admin-only write.
    let achievements;
    try {
      achievements = app.findCollectionByNameOrId('achievements');
    } catch (_) {
      achievements = new Collection({
        type: 'base',
        name: 'achievements',
        listRule: '',
        viewRule: '',
        createRule: admin,
        updateRule: admin,
        deleteRule: admin,
        fields: [
          { name: 'category', type: 'select', required: true, maxSelect: 1, values: ['charges', 'energy', 'explorer'] },
          { name: 'level', type: 'number', required: true, min: 1 },
          { name: 'threshold', type: 'number', required: true, min: 0 },
          { name: 'name', type: 'text', required: true, max: 200 },
          { name: 'description', type: 'text', max: 2000 },
          { name: 'points_reward', type: 'number', min: 0 },
          { name: 'status', type: 'select', maxSelect: 1, values: ['active', 'inactive'] },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_achievement_cat_level ON achievements (category, level)',
          'CREATE INDEX idx_achievements_category ON achievements (category)',
        ],
      });
      app.save(achievements);
    }

    // Unlocked achievements per user — owner read, server-only write.
    let userAchievements;
    try {
      userAchievements = app.findCollectionByNameOrId('user_achievements');
    } catch (_) {
      userAchievements = new Collection({
        type: 'base',
        name: 'user_achievements',
        listRule: 'user = @request.auth.id',
        viewRule: 'user = @request.auth.id',
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
          { name: 'user', type: 'relation', required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true },
          { name: 'achievement', type: 'relation', required: true, maxSelect: 1, collectionId: achievements.id, cascadeDelete: true },
          { name: 'unlocked_at', type: 'date', required: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_user_achievement ON user_achievements (user, achievement)',
          'CREATE INDEX idx_user_ach_user ON user_achievements (user)',
        ],
      });
      app.save(userAchievements);
    }

    // Seed achievement definitions with stable ids.
    const seedId = (key) => $security.sha256(key).substring(0, 15);
    const defs = [
      // ⚡ Primeira Recarga
      { category: 'charges', level: 1, threshold: 1, name: 'Iniciante', description: 'Realize sua primeira recarga.', points_reward: 10 },
      { category: 'charges', level: 2, threshold: 10, name: 'Frequente', description: 'Complete 10 recargas confirmadas.', points_reward: 25 },
      { category: 'charges', level: 3, threshold: 100, name: 'Experiente', description: 'Complete 100 recargas confirmadas.', points_reward: 50 },
      { category: 'charges', level: 4, threshold: 1000, name: 'Especialista', description: 'Complete 1.000 recargas confirmadas.', points_reward: 100 },
      { category: 'charges', level: 5, threshold: 5000, name: 'Lenda da Recarga', description: 'Complete 5.000 recargas confirmadas.', points_reward: 250 },
      // 🔋 Energia Acumulada
      { category: 'energy', level: 1, threshold: 100, name: 'Energia Inicial', description: 'Carregue 100 kWh no total.', points_reward: 10 },
      { category: 'energy', level: 2, threshold: 1000, name: 'Energia em Movimento', description: 'Carregue 1.000 kWh no total.', points_reward: 25 },
      { category: 'energy', level: 3, threshold: 10000, name: 'Potência em Ascensão', description: 'Carregue 10.000 kWh no total.', points_reward: 50 },
      { category: 'energy', level: 4, threshold: 100000, name: 'Alta Potência', description: 'Carregue 100.000 kWh no total.', points_reward: 100 },
      { category: 'energy', level: 5, threshold: 1000000, name: 'Mestre da Energia', description: 'Carregue 1.000.000 kWh no total.', points_reward: 250 },
      // 🧭 Explorador
      { category: 'explorer', level: 1, threshold: 3, name: 'Explorador Iniciante', description: 'Visite 3 eletropostos diferentes.', points_reward: 10 },
      { category: 'explorer', level: 2, threshold: 5, name: 'Desbravador', description: 'Visite 5 eletropostos diferentes.', points_reward: 15 },
      { category: 'explorer', level: 3, threshold: 10, name: 'Viajante Elétrico', description: 'Visite 10 eletropostos diferentes.', points_reward: 25 },
      { category: 'explorer', level: 4, threshold: 20, name: 'Explorador Avançado', description: 'Visite 20 eletropostos diferentes.', points_reward: 50 },
      { category: 'explorer', level: 5, threshold: 35, name: 'Desbravador Nacional', description: 'Visite 35 eletropostos diferentes.', points_reward: 75 },
      { category: 'explorer', level: 6, threshold: 50, name: 'Explorador Lendário', description: 'Visite 50 eletropostos diferentes.', points_reward: 100 },
    ];
    defs.forEach((d) => {
      const id = seedId('achievements:' + d.category + ':' + d.level);
      let r;
      try {
        r = app.findRecordById('achievements', id);
      } catch (_) {
        r = new Record(app.findCollectionByNameOrId('achievements'));
        r.id = id;
      }
      r.set('category', d.category);
      r.set('level', d.level);
      r.set('threshold', d.threshold);
      r.set('name', d.name);
      r.set('description', d.description);
      r.set('points_reward', d.points_reward);
      r.set('status', 'active');
      app.save(r);
    });
  },
  (app) => {
    try { app.delete(app.findCollectionByNameOrId('user_achievements')); } catch (_) {}
    try { app.delete(app.findCollectionByNameOrId('achievements')); } catch (_) {}
  },
);
