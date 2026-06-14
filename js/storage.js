/**
 * STORAGE.JS - Camada de Persistência
 * ------------------------------------
 * Encapsula o uso do LocalStorage. Toda a leitura/escrita
 * do app passa por aqui. Isso facilita uma migração futura
 * para IndexedDB ou sincronização em nuvem.
 *
 * Estrutura de chaves:
 *  - gymtracker.profile       -> dados do usuário
 *  - gymtracker.division      -> divisão de treinos
 *  - gymtracker.equipment     -> mapa de equipamentos disponíveis
 *  - gymtracker.workouts      -> array de sessões finalizadas
 *  - gymtracker.weightLog     -> histórico de peso corporal
 *  - gymtracker.history       -> alias de workouts (compat)
 *  - gymtracker.preferences   -> preferências gerais
 *  - gymtracker.userId        -> id único (preparado para sync)
 *  - gymtracker.cloudToken    -> placeholder para token Google
 */

const STORAGE = (() => {
  'use strict';

  // Chave de namespace para evitar colisão com outros apps
  const NAMESPACE = 'gymtracker';

  // Estrutura inicial padrão do banco
  const defaultState = {
    profile: null,
    division: null,
    equipment: {},     // { 'Hack': false, 'Leg Press': true, ... }
    workouts: [],      // [{ id, date, divisionIndex, divisionName, exercises: [...] }]
    weightLog: [],     // [{ date, weight }]
    preferences: {
      theme: 'dark',
      units: 'kg',
      restTimerSound: true
    },
    userId: null,
    cloudToken: null
  };

  /**
   * Carrega todo o estado do LocalStorage.
   * Garante que todas as chaves existam, mesmo se for a primeira vez.
   */
  function load() {
    const state = {};
    Object.keys(defaultState).forEach((key) => {
      const raw = localStorage.getItem(`${NAMESPACE}.${key}`);
      if (raw === null || raw === undefined) {
        state[key] = Array.isArray(defaultState[key])
          ? []
          : (typeof defaultState[key] === 'object' && defaultState[key] !== null)
            ? { ...defaultState[key] }
            : defaultState[key];
      } else {
        try {
          state[key] = JSON.parse(raw);
        } catch (e) {
          console.warn(`[Storage] Erro ao parsear ${key}, usando default.`, e);
          state[key] = defaultState[key];
        }
      }
    });

    // Garante um userId único para futura sincronização
    if (!state.userId) {
      state.userId = generateUUID();
      save('userId', state.userId);
    }

    return state;
  }

  /**
   * Salva uma chave específica no LocalStorage.
   */
  function save(key, value) {
    try {
      localStorage.setItem(`${NAMESPACE}.${key}`, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error(`[Storage] Erro ao salvar ${key}:`, e);
      return false;
    }
  }

  /**
   * Lê uma chave específica do LocalStorage.
   */
  function get(key, fallback = null) {
    const raw = localStorage.getItem(`${NAMESPACE}.${key}`);
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  /**
   * Reseta todo o app para o estado inicial.
   * Usado por "Configurações > Redefinir tudo".
   */
  function reset() {
    Object.keys(defaultState).forEach((key) => {
      localStorage.removeItem(`${NAMESPACE}.${key}`);
    });
    console.log('[Storage] Estado resetado.');
  }

  /**
   * Exporta um snapshot completo do estado para JSON.
   * Usado pela função "Exportar Backup".
   */
  function exportBackup() {
    const state = load();
    return JSON.stringify({
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      data: state
    }, null, 2);
  }

  /**
   * Importa um JSON de backup.
   * Valida a estrutura antes de aplicar.
   */
  function importBackup(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed.data) {
        throw new Error('JSON inválido: campo "data" ausente.');
      }
      const data = parsed.data;
      // Aplica cada chave
      Object.keys(data).forEach((key) => {
        if (defaultState.hasOwnProperty(key)) {
          save(key, data[key]);
        }
      });
      return { ok: true, message: 'Backup importado com sucesso!' };
    } catch (e) {
      console.error('[Storage] Erro ao importar backup:', e);
      return { ok: false, message: `Erro: ${e.message}` };
    }
  }

  // =============== PERFIL ===============
  function getProfile() { return get('profile'); }
  function setProfile(profile) { return save('profile', profile); }

  // =============== DIVISÃO ===============
  function getDivision() { return get('division'); }
  function setDivision(division) { return save('division', division); }

  // =============== EQUIPAMENTOS ===============
  function getEquipment() { return get('equipment', {}); }
  function setEquipment(eq) { return save('equipment', eq); }
  function setEquipmentItem(name, available) {
    const eq = getEquipment();
    eq[name] = !!available;
    return setEquipment(eq);
  }

  // =============== TREINOS / HISTÓRICO ===============
  function getWorkouts() { return get('workouts', []); }
  function addWorkout(workout) {
    const list = getWorkouts();
    list.unshift(workout); // mais recente no início
    return save('workouts', list);
  }
  function deleteWorkout(id) {
    const list = getWorkouts().filter(w => w.id !== id);
    return save('workouts', list);
  }
  function getExerciseHistory(exerciseId) {
    // Retorna um array de sessões que contêm este exercício
    const all = getWorkouts();
    const sessions = [];
    all.forEach(w => {
      const found = (w.exercises || []).find(e => e.exerciseId === exerciseId);
      if (found) {
        sessions.push({
          date: w.date,
          series: found.series,
          notes: found.notes || ''
        });
      }
    });
    return sessions;
  }

  // =============== PESO CORPORAL ===============
  function getWeightLog() { return get('weightLog', []); }
  function addWeight(weight) {
    const log = getWeightLog();
    const today = new Date().toISOString().split('T')[0];
    // Se já tem peso hoje, atualiza
    const existingIdx = log.findIndex(e => e.date === today);
    if (existingIdx >= 0) {
      log[existingIdx].weight = weight;
    } else {
      log.unshift({ date: today, weight });
    }
    return save('weightLog', log);
  }

  // =============== HELPERS ===============
  function generateUUID() {
    // RFC4122 versão 4
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // =============== EXPORTAÇÃO PÚBLICA ===============
  return {
    load,
    save,
    get,
    reset,
    exportBackup,
    importBackup,
    getProfile,
    setProfile,
    getDivision,
    setDivision,
    getEquipment,
    setEquipment,
    setEquipmentItem,
    getWorkouts,
    addWorkout,
    deleteWorkout,
    getExerciseHistory,
    getWeightLog,
    addWeight,
    generateUUID
  };
})();

// Expõe o módulo no escopo global
if (typeof window !== 'undefined') {
  window.STORAGE = STORAGE;
}
