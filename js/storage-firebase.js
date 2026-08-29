/**
 * FIREBASE STORAGE - Camada de Persistência
 * ------------------------------------------
 * Estrutura no Firestore:
 *
 *  users/{uid}                 -> profile, division, equipment, weightLog,
 *                                 measurements, preferences, schemaVersion
 *  users/{uid}/workouts/{id}   -> UM documento por treino
 *
 * Por que subcoleção: antes o histórico inteiro vivia num único campo do
 * documento do usuário. Cada treino salvo reescrevia o array completo, e o
 * limite rígido de 1 MB por documento era atingido em ~2 anos de treino —
 * com a escrita falhando em silêncio. Um documento por treino remove o teto
 * e reduz o upload de centenas de KB para ~2 KB.
 *
 * Regras de sincronização:
 *  - A nuvem NUNCA sobrescreve cegamente o local. Treinos são unidos por id,
 *    e o que só existe localmente entra numa fila de reenvio.
 *  - Toda escrita que falha marca o dado como pendente e avisa o app.
 */

const FIREBASE_STORAGE = (() => {
  'use strict';

  let currentUser = null;
  const LOCAL_CACHE_KEY = 'gymtracker_cache_v2';
  const SESSAO_KEY = 'gymtracker_sessao_ativa';
  const SCHEMA_ATUAL = 3;

  const ouvintes = { sync: [] };

  let localCache = (() => {
    try {
      const raw = localStorage.getItem(LOCAL_CACHE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      console.warn('[Storage] Erro ao ler cache local:', e);
      return {};
    }
  })();

  function persistLocalCache() {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(localCache));
      return true;
    } catch (e) {
      console.warn('[Storage] Erro ao gravar cache local:', e);
      return false;
    }
  }

  // =============== ESTADO DE SINCRONIZAÇÃO ===============
  // O app assina isto para mostrar "salvo na nuvem" ou "pendente".

  function pendentes() {
    return localCache._pendentes || [];
  }

  function marcarPendente(id) {
    const lista = pendentes();
    if (!lista.includes(id)) lista.push(id);
    localCache._pendentes = lista;
    persistLocalCache();
    avisar();
  }

  function limparPendente(id) {
    localCache._pendentes = pendentes().filter(p => p !== id);
    persistLocalCache();
    avisar();
  }

  function onSync(fn) {
    ouvintes.sync.push(fn);
  }

  function avisar() {
    const estado = {
      online: navigator.onLine,
      autenticado: !!currentUser,
      pendentes: pendentes().length
    };
    ouvintes.sync.forEach(fn => {
      try { fn(estado); } catch (e) { /* um ouvinte quebrado não derruba o resto */ }
    });
  }

  function estadoSync() {
    return {
      online: navigator.onLine,
      autenticado: !!currentUser,
      pendentes: pendentes().length
    };
  }

  // =============== INICIALIZAÇÃO ===============
  function init() {
    return new Promise((resolve) => {
      window.addEventListener('online', () => { avisar(); reenviarPendentes(); });
      window.addEventListener('offline', avisar);

      if (!auth) {
        console.warn('[Firebase] Firebase indisponível. Usando apenas armazenamento local.');
        resolve();
        return;
      }

      const safetyTimeout = setTimeout(() => {
        console.log('[Firebase] Timeout de rede, iniciando com cache local.');
        resolve();
      }, 3500);

      auth.onAuthStateChanged((user) => {
        clearTimeout(safetyTimeout);
        currentUser = user;
        avisar();
        if (user) {
          console.log('[Firebase] Autenticado:', user.email);
          syncFromFirestore().then(resolve).catch(resolve);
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
        currentUser = cred.user;
        const initialData = {
          // `onboardingCompleto: false` é o que impede o app de pular o
          // onboarding. Antes, a mera existência de `profile` já bastava para
          // o init() decidir que estava tudo configurado — e o usuário novo
          // caía numa tela "Dia de descanso" da qual não havia saída.
          profile: {
            nome: nome || email.split('@')[0],
            createdAt: new Date().toISOString(),
            onboardingCompleto: false
          },
          equipment: {},
          division: null,
          workouts: [],
          weightLog: [],
          measurements: [],
          preferences: prefsPadrao(),
          schemaVersion: SCHEMA_ATUAL
        };
        localCache = { ...initialData };
        persistLocalCache();

        if (db) {
          return db.collection('users').doc(cred.user.uid).set(initialData, { merge: true });
        }
      })
      .then(() => {
        if (auth.currentUser && typeof auth.currentUser.sendEmailVerification === 'function') {
          auth.currentUser.sendEmailVerification().catch(err => {
            console.warn('[Firebase] Falha ao enviar verificação:', err);
          });
        }
      });
  }

  function login(email, password) {
    return auth.signInWithEmailAndPassword(email, password)
      .then((cred) => {
        currentUser = cred.user;
        return syncFromFirestore();
      });
  }

  function logout() {
    return (auth ? auth.signOut() : Promise.resolve()).then(() => {
      currentUser = null;
      localCache = {};
      try {
        localStorage.removeItem(LOCAL_CACHE_KEY);
        localStorage.removeItem(SESSAO_KEY);
      } catch (e) {}
      avisar();
    });
  }

  function resetPassword(email) {
    return auth.sendPasswordResetEmail(email);
  }

  function isLoggedIn() {
    return !!currentUser || !!localCache.profile;
  }

  function getUserId() {
    return currentUser ? currentUser.uid : (localCache.userId || 'offline-user');
  }

  function getEmail() {
    return currentUser ? currentUser.email : (localCache.profile && localCache.profile.email) || '';
  }

  function prefsPadrao() {
    return {
      theme: 'dark',
      units: 'kg',
      restTimerSound: true,
      restTimerVibrate: true,
      manterTelaAcesa: true,
      pesoBarra: 20,
      anilhas: [20, 15, 10, 5, 2.5, 2, 1.5, 1]
    };
  }

  // =============== FIRESTORE ===============
  function getUserDoc() {
    if (!currentUser || !db) return null;
    return db.collection('users').doc(currentUser.uid);
  }

  function getWorkoutsCol() {
    const doc = getUserDoc();
    return doc ? doc.collection('workouts') : null;
  }

  /**
   * Une a nuvem com o local sem destruir nada.
   * Campos escalares: a nuvem vence (foram gravados por último em algum lugar).
   * Treinos: união por id — o que só existe local é preservado e reenviado.
   */
  async function syncFromFirestore() {
    const doc = getUserDoc();
    if (!doc) return;

    try {
      const snap = await doc.get();
      const locais = getWorkouts();

      if (snap.exists) {
        const cloudData = snap.data();
        const { workouts: workoutsLegado, ...resto } = cloudData;

        localCache = { ...localCache, ...resto };

        // Treinos da subcoleção + eventual array legado do documento antigo
        const daNuvem = await lerWorkoutsDaNuvem();
        const legado = Array.isArray(workoutsLegado) ? workoutsLegado : [];
        localCache.workouts = unirTreinos(locais, daNuvem.concat(legado));

        if (legado.length) await migrarLegado(legado);
        persistLocalCache();
        await reenviarPendentes();
        console.log(`[Firebase] Sincronizado. ${localCache.workouts.length} treinos.`);
      } else if (Object.keys(localCache).length > 0) {
        const { workouts, _pendentes, ...semTreinos } = localCache;
        await doc.set({ ...semTreinos, schemaVersion: SCHEMA_ATUAL }, { merge: true });
        for (const w of locais) await gravarTreino(w);
      }
      avisar();
    } catch (e) {
      console.warn('[Firebase] Offline ou erro ao sincronizar:', e);
      avisar();
    }
  }

  async function lerWorkoutsDaNuvem() {
    const col = getWorkoutsCol();
    if (!col) return [];
    try {
      // 500 treinos ~ 2,5 anos treinando 4x/semana. Suficiente para o app;
      // o histórico completo continua íntegro no Firestore.
      const snap = await col.orderBy('date', 'desc').limit(500).get();
      return snap.docs.map(d => d.data());
    } catch (e) {
      console.warn('[Firebase] Falha ao ler treinos:', e);
      return [];
    }
  }

  /** União por id, mais recente primeiro. Em empate, vence quem tem finishedAt mais novo. */
  function unirTreinos(a, b) {
    const mapa = new Map();
    [...(a || []), ...(b || [])].forEach(w => {
      if (!w || !w.id) return;
      const atual = mapa.get(w.id);
      if (!atual) { mapa.set(w.id, w); return; }
      const tA = new Date(atual.finishedAt || atual.startedAt || 0).getTime();
      const tB = new Date(w.finishedAt || w.startedAt || 0).getTime();
      if (tB > tA) mapa.set(w.id, w);
    });
    return Array.from(mapa.values()).sort((x, y) =>
      String(y.date || '').localeCompare(String(x.date || ''))
    );
  }

  /** Move o array legado do documento do usuário para a subcoleção. */
  async function migrarLegado(legado) {
    const doc = getUserDoc();
    if (!doc || !legado.length) return;
    try {
      console.log(`[Firebase] Migrando ${legado.length} treinos para a subcoleção...`);
      for (const w of legado) await gravarTreino(w);
      await doc.update({
        workouts: firebase.firestore.FieldValue.delete(),
        schemaVersion: SCHEMA_ATUAL
      });
      console.log('[Firebase] Migração concluída.');
    } catch (e) {
      console.warn('[Firebase] Falha na migração (dados continuam íntegros):', e);
    }
  }

  async function gravarTreino(w) {
    const col = getWorkoutsCol();
    if (!col) { marcarPendente(w.id); return false; }
    try {
      await col.doc(w.id).set(w);
      limparPendente(w.id);
      return true;
    } catch (e) {
      console.warn('[Firebase] Treino salvo só localmente:', e);
      marcarPendente(w.id);
      return false;
    }
  }

  /** Reenvia o que ficou preso quando o app estava sem sinal. */
  async function reenviarPendentes() {
    const lista = pendentes();
    if (!lista.length || !getWorkoutsCol()) return;
    const treinos = getWorkouts();
    for (const id of lista.slice()) {
      const w = treinos.find(t => t.id === id);
      if (w) await gravarTreino(w);
      else limparPendente(id);
    }
  }

  async function saveToFirestore(key, value) {
    localCache[key] = value;
    persistLocalCache();

    const doc = getUserDoc();
    if (!doc) return;

    try {
      await doc.set({ [key]: value }, { merge: true });
    } catch (e) {
      console.warn(`[Firebase] "${key}" salvo apenas localmente:`, e);
      marcarPendente('campo:' + key);
    }
  }

  // =============== INTERFACE ===============
  function load() { return { ...localCache }; }

  function save(key, value) {
    localCache[key] = value;
    saveToFirestore(key, value);
    return true;
  }

  function get(key, fallback = null) {
    return localCache[key] !== undefined && localCache[key] !== null ? localCache[key] : fallback;
  }

  /** Apaga tudo: memória, localStorage e nuvem. */
  async function reset() {
    const doc = getUserDoc();
    const col = getWorkoutsCol();

    localCache = {};
    // Sem isto, o `location.reload()` que vem em seguida relê o localStorage
    // intacto e os dados "apagados" voltam inteiros.
    try {
      localStorage.removeItem(LOCAL_CACHE_KEY);
      localStorage.removeItem(SESSAO_KEY);
    } catch (e) {}

    if (col) {
      try {
        const snap = await col.get();
        await Promise.all(snap.docs.map(d => d.ref.delete()));
      } catch (e) {
        console.warn('[Firebase] Falha ao apagar treinos da nuvem:', e);
      }
    }
    if (doc) {
      try {
        await doc.set({
          profile: null, equipment: {}, division: null,
          weightLog: [], measurements: [],
          preferences: prefsPadrao(), schemaVersion: SCHEMA_ATUAL
        });
      } catch (e) {
        console.warn('[Firebase] Falha ao limpar documento:', e);
      }
    }
    return true;
  }

  // =============== BACKUP ===============
  function exportBackup() {
    return JSON.stringify({
      version: '2.1.0',
      schemaVersion: SCHEMA_ATUAL,
      exportedAt: new Date().toISOString(),
      data: { ...localCache, workouts: getWorkouts() }
    }, null, 2);
  }

  function importBackup(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      const dados = parsed && parsed.data;
      if (!dados || typeof dados !== 'object') {
        return { ok: false, message: 'Arquivo sem o campo "data". Use um backup exportado pelo GymTracker.' };
      }
      // Validação mínima: sem isto, um JSON qualquer vira o estado do app.
      const esperados = ['profile', 'division', 'equipment', 'workouts', 'weightLog'];
      const achados = esperados.filter(k => k in dados);
      if (achados.length < 2) {
        return { ok: false, message: 'Este arquivo não parece um backup do GymTracker.' };
      }
      if (dados.workouts && !Array.isArray(dados.workouts)) {
        return { ok: false, message: 'O histórico do arquivo está corrompido.' };
      }

      localCache = {
        ...dados,
        workouts: Array.isArray(dados.workouts) ? dados.workouts : [],
        preferences: { ...prefsPadrao(), ...(dados.preferences || {}) },
        schemaVersion: SCHEMA_ATUAL
      };
      // Sem persistir, o reload logo em seguida desfazia a importação inteira.
      if (!persistLocalCache()) {
        return { ok: false, message: 'Sem espaço no armazenamento do navegador.' };
      }

      const doc = getUserDoc();
      if (doc) {
        const { workouts, _pendentes, ...resto } = localCache;
        doc.set(resto, { merge: true }).catch(e => console.warn('[Firebase] Import parcial:', e));
        workouts.forEach(w => gravarTreino(w));
      }
      const n = localCache.workouts.length;
      return { ok: true, message: `Backup importado: ${n} treino${n === 1 ? '' : 's'}.` };
    } catch (e) {
      return { ok: false, message: 'Arquivo inválido: ' + e.message };
    }
  }

  // =============== PERFIL ===============
  function getProfile() { return get('profile'); }
  function setProfile(profile) { return save('profile', profile); }

  /** O onboarding só é considerado feito quando existe perfil E divisão. */
  function onboardingCompleto() {
    const p = getProfile();
    const d = getDivision();
    if (!p) return false;
    if (p.onboardingCompleto === false) return false;
    return !!(p.objetivo && d && Array.isArray(d.dias) && d.dias.length);
  }

  // =============== DIVISÃO ===============
  // Guardada como OBJETO. Antes era um array com propriedades anexadas
  // (daysPerWeek, createdAt, workoutsCompleted) — que o JSON.stringify de um
  // array descarta silenciosamente, então nada disso chegava ao disco.
  function getDivision() {
    const d = get('division');
    if (!d) return null;
    if (Array.isArray(d)) {
      return { dias: d, daysPerWeek: d.length, createdAt: null, workoutsCompleted: 0 };
    }
    return d;
  }
  function setDivision(division) { return save('division', division); }

  // =============== EQUIPAMENTOS ===============
  function getEquipment() { return get('equipment', {}); }
  function setEquipment(eq) { return save('equipment', eq); }
  function setEquipmentItem(name, available) {
    const eq = { ...getEquipment() };
    eq[name] = !!available;
    return setEquipment(eq);
  }

  // =============== TREINOS ===============
  function getWorkouts() {
    const lista = get('workouts', []);
    return Array.isArray(lista) ? lista : [];
  }

  function addWorkout(workout) {
    const lista = getWorkouts().filter(w => w.id !== workout.id);
    lista.unshift(workout);
    lista.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    localCache.workouts = lista;
    persistLocalCache();
    gravarTreino(workout);
    return true;
  }

  function deleteWorkout(id) {
    localCache.workouts = getWorkouts().filter(w => w.id !== id);
    persistLocalCache();
    limparPendente(id);
    const col = getWorkoutsCol();
    if (col) col.doc(id).delete().catch(e => console.warn('[Firebase] Falha ao excluir:', e));
    return true;
  }

  function getExerciseHistory(exerciseId) {
    const sessions = [];
    getWorkouts().forEach(w => {
      (w.exercises || []).forEach(e => {
        if (e.exerciseId === exerciseId) {
          sessions.push({
            date: w.date,
            workoutId: w.id,
            series: e.series || [],
            notes: e.notes || ''
          });
        }
      });
    });
    return sessions.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }

  // =============== SESSÃO EM ANDAMENTO ===============
  // Fica só no localStorage: é volátil por natureza e não vale uma escrita
  // na nuvem a cada série marcada. O que importa é sobreviver ao navegador
  // descartar a aba — o que acontece toda vez que a tela apaga na academia.
  function salvarSessao(sessao) {
    try {
      localStorage.setItem(SESSAO_KEY, JSON.stringify(sessao));
      return true;
    } catch (e) {
      console.warn('[Storage] Falha ao salvar sessão:', e);
      return false;
    }
  }

  function lerSessao() {
    try {
      const raw = localStorage.getItem(SESSAO_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      // Sessão de mais de 8 horas quase certamente foi esquecida aberta.
      const inicio = new Date(s.startedAt || 0).getTime();
      if (!inicio || Date.now() - inicio > 8 * 3600000) {
        limparSessao();
        return null;
      }
      return s;
    } catch (e) {
      return null;
    }
  }

  function limparSessao() {
    try { localStorage.removeItem(SESSAO_KEY); } catch (e) {}
  }

  // =============== PESO CORPORAL ===============
  function getWeightLog() {
    const l = get('weightLog', []);
    return Array.isArray(l) ? l : [];
  }

  function addWeight(weight) {
    const log = getWeightLog().slice();
    const hoje = GYM.hoje();
    const idx = log.findIndex(e => e.date === hoje);
    if (idx >= 0) log[idx].weight = weight;
    else log.unshift({ date: hoje, weight });
    log.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return save('weightLog', log);
  }

  // =============== MEDIDAS CORPORAIS ===============
  function getMeasurements() {
    const m = get('measurements', []);
    return Array.isArray(m) ? m : [];
  }

  function addMeasurement(registro) {
    const lista = getMeasurements().slice();
    const hoje = GYM.hoje();
    const idx = lista.findIndex(e => e.date === hoje);
    const novo = { date: hoje, ...registro };
    if (idx >= 0) lista[idx] = { ...lista[idx], ...novo };
    else lista.unshift(novo);
    lista.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return save('measurements', lista);
  }

  // =============== PREFERÊNCIAS ===============
  function getPreferences() {
    return { ...prefsPadrao(), ...(get('preferences', {}) || {}) };
  }
  function setPreference(chave, valor) {
    const p = getPreferences();
    p[chave] = valor;
    return save('preferences', p);
  }

  // =============== HELPERS ===============
  function generateUUID() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  return {
    init, register, login, logout, resetPassword,
    isLoggedIn, getUserId, getEmail, onboardingCompleto,
    load, save, get, reset,
    exportBackup, importBackup,
    getProfile, setProfile,
    getDivision, setDivision,
    getEquipment, setEquipment, setEquipmentItem,
    getWorkouts, addWorkout, deleteWorkout, getExerciseHistory,
    salvarSessao, lerSessao, limparSessao,
    getWeightLog, addWeight,
    getMeasurements, addMeasurement,
    getPreferences, setPreference,
    onSync, estadoSync, reenviarPendentes,
    generateUUID
  };
})();

if (typeof window !== 'undefined') {
  window.STORAGE = FIREBASE_STORAGE;
}
