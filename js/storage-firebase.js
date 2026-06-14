/**
 * FIREBASE STORAGE - Camada de Persistência com Firestore
 * ------------------------------------
 * Substitui o LocalStorage pelo Firestore para salvar
 * dados do usuário, treinos e equipamentos na nuvem.
 *
 * Estrutura no Firestore:
 *  users/{uid}/
 *    - profile: { nome, objetivo, nivel, experiencia, ...)
 *    - division: { ... }
 *    - equipment: { 'Hack': false, 'Leg Press': true, ... }
 *    - workouts: [{ id, date, divisionIndex, divisionName, exercises }]
 *    - weightLog: [{ date, weight }]
 *    - preferences: { theme, units, restTimerSound }
 */

const FIREBASE_STORAGE = (() => {
  'use strict';

  let currentUser = null;
  let localCache = {};

  // =============== INICIALIZAÇÃO ===============
  function init() {
    return new Promise((resolve) => {
      if (!auth) {
        console.warn('[Firebase] Firebase não disponível. Usando localStorage.');
        resolve();
        return;
      }

      auth.onAuthStateChanged((user) => {
        currentUser = user;
        if (user) {
          console.log('[Firebase] Usuário logado:', user.email);
          syncFromFirestore().then(resolve);
        } else {
          console.log('[Firebase] Nenhum usuário logado.');
          resolve();
        }
      });
    });
  }

  // =============== AUTENTICAÇÃO ===============
  function register(email, password, nome) {
    return auth.createUserWithEmailAndPassword(email, password)
      .then((cred) => {
        // Cria perfil inicial
        return db.collection('users').doc(cred.user.uid).set({
          profile: { nome: nome || email.split('@')[0], createdAt: new Date().toISOString() },
          equipment: {},
          division: null,
          workouts: [],
          weightLog: [],
          preferences: { theme: 'dark', units: 'kg', restTimerSound: true }
        });
      })
      .then(() => auth.currentUser.sendEmailVerification());
  }

  function login(email, password) {
    return auth.signInWithEmailAndPassword(email, password);
  }

  function logout() {
    return auth.signOut().then(() => {
      currentUser = null;
      localCache = {};
    });
  }

  function resetPassword(email) {
    return auth.sendPasswordResetEmail(email);
  }

  function isLoggedIn() {
    return !!currentUser;
  }

  function getUserId() {
    return currentUser ? currentUser.uid : null;
  }

  // =============== FIRESTORE OPERATIONS ===============
  function getUserDoc() {
    if (!currentUser || !db) return null;
    return db.collection('users').doc(currentUser.uid);
  }

  async function syncFromFirestore() {
    const doc = getUserDoc();
    if (!doc) return;

    try {
      const snap = await doc.get();
      if (snap.exists) {
        localCache = snap.data();
        console.log('[Firebase] Dados carregados do Firestore.');
      }
    } catch (e) {
      console.error('[Firebase] Erro ao carregar dados:', e);
    }
  }

  async function saveToFirestore(key, value) {
    localCache[key] = value;
    const doc = getUserDoc();
    if (!doc) return;

    try {
      await doc.update({ [key]: value });
    } catch (e) {
      console.error(`[Firebase] Erro ao salvar ${key}:`, e);
    }
  }

  // =============== INTERFACE COMPATÍVEL ===============
  function load() {
    return { ...localCache };
  }

  function save(key, value) {
    localCache[key] = value;
    saveToFirestore(key, value);
    return true;
  }

  function get(key, fallback = null) {
    return localCache[key] !== undefined ? localCache[key] : fallback;
  }

  function reset() {
    localCache = {};
    const doc = getUserDoc();
    if (doc) {
      doc.set({
        profile: null,
        equipment: {},
        division: null,
        workouts: [],
        weightLog: [],
        preferences: { theme: 'dark', units: 'kg', restTimerSound: true }
      });
    }
  }

  // =============== EXPORTAÇÃO/IMPORTAÇÃO ===============
  function exportBackup() {
    return JSON.stringify({
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      data: localCache
    }, null, 2);
  }

  function importBackup(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed.data) throw new Error('JSON inválido.');
      localCache = parsed.data;
      const doc = getUserDoc();
      if (doc) doc.set(localCache);
      return { ok: true, message: 'Backup importado com sucesso!' };
    } catch (e) {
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
    list.unshift(workout);
    return save('workouts', list);
  }
  function deleteWorkout(id) {
    const list = getWorkouts().filter(w => w.id !== id);
    return save('workouts', list);
  }
  function getExerciseHistory(exerciseId) {
    const all = getWorkouts();
    const sessions = [];
    all.forEach(w => {
      const found = (w.exercises || []).find(e => e.exerciseId === exerciseId);
      if (found) {
        sessions.push({ date: w.date, series: found.series, notes: found.notes || '' });
      }
    });
    return sessions;
  }

  // =============== PESO CORPORAL ===============
  function getWeightLog() { return get('weightLog', []); }
  function addWeight(weight) {
    const log = getWeightLog();
    const today = new Date().toISOString().split('T')[0];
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
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // =============== EXPORTAÇÃO PÚBLICA ===============
  return {
    init,
    register,
    login,
    logout,
    resetPassword,
    isLoggedIn,
    getUserId,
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

if (typeof window !== 'undefined') {
  window.STORAGE = FIREBASE_STORAGE;
}
