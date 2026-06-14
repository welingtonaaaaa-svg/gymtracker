/**
 * APP.JS - GymTracker (Personal Trainer Digital)
 * -----------------------------------------------
 * Controlador principal. Implementa:
 *  - Roteamento por hash (#hoje, #treinos, etc.)
 *  - Onboarding inicial (perfil + divisão)
 *  - Tela "Hoje" com sugestão de treino do dia
 *  - Onboarding de equipamentos (1ª vez de cada exercício)
 *  - Execução de treino (séries, pesos, descanso, progresso)
 *  - Histórico com gráficos
 *  - Estatísticas
 *  - Calendário
 *  - Perfil + backup
 *
 * Estrutura preparada para:
 *  - Login Google (placeholder)
 *  - Sincronização em nuvem
 *  - IA para sugerir treinos
 *  - Compartilhamento
 *
 * Dependências globais (carregadas em index.html):
 *  - window.STORAGE
 *  - window.EXERCISES
 *  - window.DIVISIONS
 *  - window.GROUP_ALIASES
 *  - window.EQUIPMENT_SUBSTITUTIONS
 *  - window.CHARTS
 *  - Chart (Chart.js)
 */

(() => {
  'use strict';

  // =============== ESTADO GLOBAL ===============
  const state = {
    profile: null,
    division: null,
    equipment: {},
    currentWorkout: null, // treino em andamento
    currentExerciseIdx: 0,
    restTimer: null,
    restRemaining: 0
  };

  // =============== INICIALIZAÇÃO ===============
  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    // Inicializa Firebase
    await STORAGE.init();

    // Verifica se está logado
    if (!STORAGE.isLoggedIn()) {
      showScreen('auth');
      return;
    }

    // Carrega estado persistido
    state.profile = STORAGE.getProfile();
    state.division = STORAGE.getDivision();
    state.equipment = STORAGE.getEquipment();

    // Configura navegação inferior
    setupNavigation();

    // Decide a tela inicial
    if (!state.profile) {
      navigate('onboarding');
      showOnboardingStep(0);
    } else {
      // Garante que o usuário respondeu os equipamentos básicos
      navigate('hoje');
    }

    // Listener de hashchange para roteamento
    window.addEventListener('hashchange', handleRoute);
    handleRoute();
  }

  function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const screen = document.getElementById(`screen-${screenId}`);
    if (screen) screen.classList.add('active');
  }

  // =============== ROTEAMENTO ===============
  function handleRoute() {
    const hash = location.hash.replace('#', '') || 'hoje';
    // Esconde todas as telas
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    // Mostra a tela correspondente
    const screen = document.getElementById(`screen-${hash}`);
    if (screen) {
      screen.classList.add('active');
      // Renderiza dados específicos
      onScreenEnter(hash);
    }
    // Atualiza navegação inferior
    document.querySelectorAll('.nav-item').forEach(n => {
      n.classList.toggle('active', n.dataset.target === hash);
    });
  }

  function navigate(target) {
    location.hash = target;
  }

  function onScreenEnter(name) {
    switch (name) {
      case 'hoje': renderHoje(); break;
      case 'treinos': renderTreinos(); break;
      case 'historico': renderHistorico(); break;
      case 'estatisticas': renderEstatisticas(); break;
      case 'perfil': renderPerfil(); break;
      case 'calendario': renderCalendario(); break;
      case 'equipamentos': renderEquipamentos(); break;
      case 'backup': renderBackup(); break;
    }
  }

  function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(item.dataset.target);
      });
    });
  }

  // =============== ONBOARDING ===============
  // Fluxo multi-step para configurar o perfil e divisão.
  let onboardingData = {};

  function showOnboardingStep(step) {
    document.querySelectorAll('.onboarding-step').forEach(s => s.classList.remove('active'));
    const el = document.getElementById(`onb-${step}`);
    if (el) el.classList.add('active');
  }

  function onboardingNext(step) {
    // Validação básica
    if (step === 0) {
      if (!onboardingData.nome) {
        toast('Digite seu nome.');
        return;
      }
    } else if (step === 1) {
      if (!onboardingData.idade || !onboardingData.altura || !onboardingData.peso) {
        toast('Preencha todos os campos.');
        return;
      }
    } else if (step === 2) {
      if (!onboardingData.objetivo) {
        toast('Escolha um objetivo.');
        return;
      }
    } else if (step === 3) {
      if (!onboardingData.diasSemana) {
        toast('Escolha quantos dias por semana.');
        return;
      }
    } else if (step === 4) {
      // Divisão gerada automaticamente; usuário pode editar
      if (!state.division) {
        toast('Gere a divisão primeiro.');
        return;
      }
    }
    showOnboardingStep(step + 1);
  }

  function onboardingPrev(step) {
    showOnboardingStep(Math.max(0, step - 1));
  }

  // Captura inputs do onboarding
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.dataset.field) return;
    onboardingData[t.dataset.field] = t.value;
  });

  // Botões de objetivo / dias
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-onb-option]');
    if (!btn) return;
    const field = btn.dataset.onbField;
    const value = btn.dataset.onbOption;
    onboardingData[field] = value;
    // Marca botão ativo
    btn.parentElement.querySelectorAll('[data-onb-option]').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
  });

  // Gera a divisão
  function generateDivision() {
    const days = parseInt(onboardingData.diasSemana);
    if (!days || !DIVISIONS[days]) {
      toast('Escolha um número de dias válido.');
      return;
    }
    state.division = JSON.parse(JSON.stringify(DIVISIONS[days]));
    state.division.daysPerWeek = days;
    state.division.createdAt = new Date().toISOString();
    state.division.workoutsCompleted = 0; // contador de sessões
    // Renderiza editor de divisão
    renderDivisionEditor();
    showOnboardingStep(4);
  }

  function renderDivisionEditor() {
    const container = document.getElementById('division-editor');
    if (!container) return;
    container.innerHTML = '';
    state.division.forEach((day, idx) => {
      const div = document.createElement('div');
      div.className = 'division-item';
      div.innerHTML = `
        <div class="division-header">
          <span class="division-day">Dia ${idx + 1}</span>
          <input type="text" class="division-name" value="${day.nome}" data-idx="${idx}" />
        </div>
        <div class="division-groups">
          ${day.grupos.map(g => `<span class="group-chip">${g}</span>`).join('')}
        </div>
      `;
      container.appendChild(div);
    });
  }

  // Salva a divisão após edição dos nomes
  document.addEventListener('input', (e) => {
    if (e.target.classList && e.target.classList.contains('division-name')) {
      const idx = parseInt(e.target.dataset.idx);
      state.division[idx].nome = e.target.value;
    }
  });

  // Finaliza o onboarding
  function finishOnboarding() {
    // Salva perfil
    state.profile = {
      nome: onboardingData.nome,
      idade: parseInt(onboardingData.idade),
      sexo: onboardingData.sexo || 'não informado',
      altura: parseFloat(onboardingData.altura),
      peso: parseFloat(onboardingData.peso),
      objetivo: onboardingData.objetivo,
      diasSemana: parseInt(onboardingData.diasSemana),
      createdAt: new Date().toISOString()
    };
    STORAGE.setProfile(state.profile);
    STORAGE.setDivision(state.division);
    // Adiciona peso inicial ao log
    STORAGE.addWeight(state.profile.peso);
    toast(`Bem-vindo, ${state.profile.nome}!`);
    navigate('hoje');
  }

  // =============== TELA "HOJE" ===============
  function renderHoje() {
    if (!state.profile) return;

    // Saudação conforme horário
    const hora = new Date().getHours();
    let saudacao = 'Bom dia';
    if (hora >= 12 && hora < 18) saudacao = 'Boa tarde';
    else if (hora >= 18) saudacao = 'Boa noite';

    document.getElementById('hoje-saudacao').textContent =
      `${saudacao}, ${state.profile.nome.split(' ')[0]}`;

    // Calcula treino do dia
    const todayWorkout = getTodayWorkout();
    if (todayWorkout) {
      document.getElementById('hoje-treino-nome').textContent = todayWorkout.nome;
      // Sugere exercícios para este treino
      const exercicios = suggestExercisesForDay(todayWorkout);
      document.getElementById('hoje-qtd-exercicios').textContent = exercicios.length;
      const tempoEstimado = exercicios.reduce((acc, e) => acc + (e.series * 2.5 + 1), 0);
      document.getElementById('hoje-tempo').textContent = `~${Math.round(tempoEstimado)} min`;
    } else {
      document.getElementById('hoje-treino-nome').textContent = 'Descanso';
      document.getElementById('hoje-qtd-exercicios').textContent = 0;
      document.getElementById('hoje-tempo').textContent = '0 min';
    }

    // Último treino
    const workouts = STORAGE.getWorkouts();
    const last = workouts[0];
    const lastEl = document.getElementById('hoje-ultimo-treino');
    if (last) {
      lastEl.innerHTML = `<strong>${last.divisionName}</strong><br><span class="muted">${formatLongDate(last.date)}</span>`;
    } else {
      lastEl.innerHTML = `<span class="muted">Nenhum treino registrado ainda.</span>`;
    }

    // Botão iniciar
    const btn = document.getElementById('btn-iniciar-treino');
    if (todayWorkout) {
      btn.disabled = false;
      btn.textContent = 'INICIAR TREINO';
      btn.onclick = () => startWorkout(todayWorkout);
    } else {
      btn.disabled = true;
      btn.textContent = 'DIA DE DESCANSO';
      btn.onclick = null;
    }

    // Streak
    renderStreak();
  }

  function getTodayWorkout() {
    if (!state.division || !state.division.length) return null;
    // Acha a data do último treino
    const workouts = STORAGE.getWorkouts();
    const last = workouts[0];

    // Calcula o índice do treino atual baseado no histórico
    let idx = 0;
    if (last) {
      const lastDate = new Date(last.date);
      const daysSince = Math.floor((Date.now() - lastDate.getTime()) / 86400000);
      // Se o último treino foi hoje mesmo, sugere o próximo
      if (daysSince === 0) {
        idx = (last.divisionIndex + 1) % state.division.length;
      } else {
        // Calcula quantos dias treinaram-se desde o início
        // Para simplificar, usa sequência baseada na ordem
        idx = (last.divisionIndex + 1) % state.division.length;
      }
    }

    return {
      ...state.division[idx],
      divisionIndex: idx
    };
  }

  function renderStreak() {
    const workouts = STORAGE.getWorkouts();
    const workoutsByDate = new Set(workouts.map(w => w.date));
    let streak = 0;
    let cur = new Date();
    cur.setHours(0,0,0,0);
    while (workoutsByDate.has(cur.toISOString().split('T')[0])) {
      streak++;
      cur.setDate(cur.getDate() - 1);
    }
    document.getElementById('hoje-streak').textContent = streak;
  }

  // =============== SUGESTÃO DE EXERCÍCIOS ===============
  // Para um dia da divisão, monta uma lista de exercícios
  // considerando os grupos musculares e os equipamentos disponíveis.
  function suggestExercisesForDay(day) {
    const gruposAlvo = new Set();
    day.grupos.forEach(g => {
      const alias = GROUP_ALIASES[g];
      if (Array.isArray(alias)) alias.forEach(a => gruposAlvo.add(a));
      else if (alias) gruposAlvo.add(alias);
    });

    // Filtra exercícios do banco
    let pool = window.EXERCISES.filter(ex => gruposAlvo.has(ex.grupo));

    // Aplica lógica de equipamentos: prioriza os que o usuário tem
    pool = pool.map(ex => {
      const eq = ex.equipamento;
      const tem = state.equipment[eq] !== false; // default = true
      return { ex, tem };
    });

    // Ordena: 1º os que tem equipamento, 2º os sem
    pool.sort((a, b) => (b.tem ? 1 : 0) - (a.tem ? 1 : 0));

    // Limita para 6-8 exercícios por sessão
    const target = Math.min(8, Math.max(5, pool.length));
    return pool.slice(0, target).map(p => p.ex);
  }

  // =============== EXECUÇÃO DO TREINO ===============
  async function startWorkout(day) {
    const exercicios = suggestExercisesForDay(day);
    if (!exercicios.length) {
      toast('Nenhum exercício encontrado para este treino.');
      return;
    }

    // Verifica se precisa perguntar sobre equipamentos
    const needAsk = exercicios.some(ex => state.equipment[ex.equipamento] === undefined);
    if (needAsk) {
      // Inicia fluxo de equipamento
      state._pendingWorkout = { day, exercicios };
      navigate('equipamentos-onboarding');
      startEquipmentOnboarding();
      return;
    }

    // Aplica substituições para exercícios sem equipamento
    const exerciciosFinais = exercicios.map(ex => {
      const eq = ex.equipamento;
      if (state.equipment[eq] === false) {
        const sub = findSubstitute(ex);
        if (sub) return { ...ex, _substituidoPor: sub.nome, _originalId: ex.id };
      }
      return ex;
    });

    // Cria sessão em memória
    state.currentWorkout = {
      id: STORAGE.generateUUID(),
      date: new Date().toISOString().split('T')[0],
      startedAt: new Date().toISOString(),
      divisionIndex: day.divisionIndex,
      divisionName: day.nome,
      exercises: exerciciosFinais.map(ex => ({
        exerciseId: ex._originalId || ex.id,
        exerciseIdOriginal: ex._originalId || ex.id,
        exerciseObj: ex, // denormalizado para fácil acesso
        series: criarSeriesVazias(ex.series || 3),
        notes: ''
      }))
    };
    state.currentExerciseIdx = 0;
    navigate('treino-em-andamento');
    renderCurrentExercise();
  }

  function criarSeriesVazias(n) {
    // Carrega o último peso usado se houver
    return Array.from({ length: n }, (_, i) => ({
      idx: i,
      peso: 0,
      reps: '',
      feito: false
    }));
  }

  // Tenta achar substituto para um exercício cujo equipamento não está disponível.
  function findSubstitute(exercise) {
    const ordem = EQUIPMENT_SUBSTITUTIONS[exercise.equipamento] || [];
    for (const eqAlt of ordem) {
      // Procura um exercício que atinja o mesmo grupo muscular
      const alt = window.EXERCISES.find(e =>
        e.grupo === exercise.grupo &&
        e.equipamento === eqAlt &&
        e.id !== exercise.id
      );
      if (alt && state.equipment[alt.equipamento] !== false) {
        return alt;
      }
    }
    return null;
  }

  // =============== ONBOARDING DE EQUIPAMENTOS ===============
  let _eqQueue = [];
  let _eqIdx = 0;

  function startEquipmentOnboarding() {
    const exercicios = state._pendingWorkout.exercicios;
    // Cria fila única de equipamentos únicos
    const unicos = new Map();
    exercicios.forEach(ex => {
      if (state.equipment[ex.equipamento] === undefined) {
        unicos.set(ex.equipamento, ex);
      }
    });
    _eqQueue = Array.from(unicos.values());
    _eqIdx = 0;
    renderEquipmentQuestion();
  }

  function renderEquipmentQuestion() {
    if (_eqIdx >= _eqQueue.length) {
      // Terminou; inicia treino de fato
      const { day, exercicios } = state._pendingWorkout;
      delete state._pendingWorkout;
      navigate('treino-em-andamento');
      // Continua startWorkout sem refazer pergunta
      const exerciciosFinais = exercicios.map(ex => {
        if (state.equipment[ex.equipamento] === false) {
          const sub = findSubstitute(ex);
          if (sub) return { ...ex, _substituidoPor: sub.nome, _originalId: ex.id };
        }
        return ex;
      });
      state.currentWorkout = {
        id: STORAGE.generateUUID(),
        date: new Date().toISOString().split('T')[0],
        startedAt: new Date().toISOString(),
        divisionIndex: day.divisionIndex,
        divisionName: day.nome,
        exercises: exerciciosFinais.map(ex => ({
          exerciseId: ex._originalId || ex.id,
          exerciseIdOriginal: ex._originalId || ex.id,
          exerciseObj: ex,
          series: criarSeriesVazias(ex.series || 3),
          notes: ''
        }))
      };
      state.currentExerciseIdx = 0;
      renderCurrentExercise();
      return;
    }

    const ex = _eqQueue[_eqIdx];
    const slot = document.getElementById('eq-question');
    slot.innerHTML = `
      <div class="eq-card">
        <h3>Equipamento ${_eqIdx + 1} de ${_eqQueue.length}</h3>
        <p>Existe este equipamento na sua academia?</p>
        <div class="eq-image">
          ${getEquipmentImage(ex.equipamento)}
        </div>
        <h2 class="eq-name">${ex.equipamento}</h2>
        <p class="muted">Usado em: <strong>${ex.nome}</strong></p>
        <div class="eq-buttons">
          <button class="btn btn-primary" onclick="window.GymApp.answerEquipment(true)">SIM</button>
          <button class="btn btn-secondary" onclick="window.GymApp.answerEquipment(false)">NÃO</button>
        </div>
      </div>
    `;
  }

  function answerEquipment(yes) {
    const ex = _eqQueue[_eqIdx];
    STORAGE.setEquipmentItem(ex.equipamento, yes);
    state.equipment[ex.equipamento] = yes;
    _eqIdx++;
    renderEquipmentQuestion();
  }

  // Mapeamento de equipamentos para imagens reais (JPG via Pollinations.ai)
  const EQUIPMENT_IMAGES = {
    'Barra': 'assets/exercises/equipment/barra.jpg',
    'Halteres': 'assets/exercises/equipment/halteres.jpg',
    'Smith': 'assets/exercises/equipment/smith.jpg',
    'Polia': 'assets/exercises/equipment/polia.jpg',
    'Cross': 'assets/exercises/equipment/cross.jpg',
    'Máquina': 'assets/exercises/equipment/maquina.jpg',
    'Leg Press': 'assets/exercises/equipment/legpress.jpg',
    'Hack': 'assets/exercises/equipment/hack.jpg',
    'Cadeira extensora': 'assets/exercises/equipment/cadeira_extensora.jpg',
    'Cadeira flexora': 'assets/exercises/equipment/cadeira_flexora.jpg',
    'Mesa flexora': 'assets/exercises/equipment/mesa_flexora.jpg',
    'Banco': 'assets/exercises/equipment/banco.jpg',
    'Máquina específica': 'assets/exercises/equipment/maquina_especifica.jpg',
    'Peso corporal': 'assets/exercises/equipment/peso_corporal.jpg'
  };

  // Retorna HTML com imagem real do equipamento
  function getEquipmentImage(name) {
    const imgSrc = EQUIPMENT_IMAGES[name];
    if (imgSrc) {
      return `<img src="${imgSrc}" alt="${name}" style="width: 100%; height: 100%; object-fit: contain;">`;
    }
    // Fallback para equipamentos não mapeados
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><circle cx="100" cy="100" r="40" fill="#5dffd1"/><text x="100" y="110" text-anchor="middle" fill="#0f1419" font-size="20" font-weight="bold">?</text></svg>`;
  }

  // =============== RENDER DO EXERCÍCIO ATUAL ===============
  function renderCurrentExercise() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    if (!ex) {
      finishWorkout();
      return;
    }
    const def = ex.exerciseObj;

    // Cabeçalho
    document.getElementById('ex-nome').textContent = def.nome;
    document.getElementById('ex-grupo').textContent = def.grupo;
    if (def._substituidoPor) {
      document.getElementById('ex-substituicao').textContent = `Substituído por: ${def._substituidoPor}`;
      document.getElementById('ex-substituicao').style.display = 'block';
    } else {
      document.getElementById('ex-substituicao').style.display = 'none';
    }

    // Imagem
    document.getElementById('ex-imagem').src = def.imagem;
    document.getElementById('ex-imagem').onerror = () => {
      // Fallback para imagem genérica
      document.getElementById('ex-imagem').src = 'data:image/svg+xml;utf8,' + encodeURIComponent(genericExerciseSVG(def.nome));
    };

    // Vídeo
    document.getElementById('ex-video').src = def.video;
    document.getElementById('ex-descricao').textContent = def.descricao;
    document.getElementById('ex-erros').textContent = def.erros;
    document.getElementById('ex-dicas').textContent = def.dicas;
    document.getElementById('ex-equipamento').textContent = def.equipamento;
    document.getElementById('ex-descanso').textContent = def.descanso + 's';

    // Séries
    renderSeries(ex);

    // Progresso
    const total = state.currentWorkout.exercises.length;
    const cur = state.currentExerciseIdx + 1;
    document.getElementById('ex-progresso').textContent = `${cur} de ${total} exercícios`;
    document.getElementById('ex-progresso-bar').style.width = `${(cur / total) * 100}%`;

    // Botões
    document.getElementById('btn-ex-anterior').disabled = state.currentExerciseIdx === 0;

    // Última carga (sugestão)
    const historico = STORAGE.getExerciseHistory(def._originalId || def.id);
    const lastWorkout = historico[0];
    let sugestaoCarga = '';
    if (lastWorkout) {
      const maxPeso = lastWorkout.series.reduce((acc, s) => Math.max(acc, s.peso || 0), 0);
      if (maxPeso > 0) {
        sugestaoCarga = `Última carga: ${maxPeso}kg`;
        // Verifica progressão
        const todasFeitas = lastWorkout.series.every(s => s.peso > 0 && s.reps);
        if (todasFeitas) {
          sugestaoCarga += ` • Sugestão: aumentar 2kg`;
        }
      }
    }
    const sugEl = document.getElementById('ex-sugestao');
    if (sugEl) sugEl.textContent = sugestaoCarga;
  }

  function genericExerciseSVG(nome) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#1a1f2e"/><circle cx="200" cy="150" r="60" fill="#5dffd1"/><text x="200" y="160" text-anchor="middle" fill="#0f1419" font-size="20" font-weight="bold" font-family="Arial">${nome.slice(0, 8)}</text></svg>`;
  }

  function renderSeries(ex) {
    const container = document.getElementById('series-container');
    container.innerHTML = '';
    const historico = STORAGE.getExerciseHistory(ex.exerciseId);
    const last = historico[0];

    ex.series.forEach((serie, idx) => {
      // Pré-preenche peso do último treino
      if (last && last.series[idx] && serie.peso === 0) {
        serie.peso = last.series[idx].peso || 0;
        serie.reps = last.series[idx].reps || '';
      }
      const div = document.createElement('div');
      div.className = 'serie-item' + (serie.feito ? ' done' : '');
      div.innerHTML = `
        <div class="serie-num">${idx + 1}</div>
        <div class="serie-fields">
          <label>
            <span>Peso (kg)</span>
            <input type="number" min="0" step="0.5" data-field="peso" data-idx="${idx}" value="${serie.peso || ''}" inputmode="decimal">
          </label>
          <label>
            <span>Reps</span>
            <input type="text" data-field="reps" data-idx="${idx}" value="${serie.reps || ''}" placeholder="ex: 10" inputmode="numeric">
          </label>
        </div>
        <button class="serie-check" data-idx="${idx}" aria-label="Marcar série como feita">${serie.feito ? '✓' : '○'}</button>
      `;
      container.appendChild(div);
    });
  }

  // Captura inputs de séries
  document.addEventListener('input', (e) => {
    if (!state.currentWorkout) return;
    if (!e.target.dataset.field) return;
    if (e.target.closest('#series-container') === null) return;
    const idx = parseInt(e.target.dataset.idx);
    const field = e.target.dataset.field;
    const serie = state.currentWorkout.exercises[state.currentExerciseIdx].series[idx];
    if (field === 'peso') serie.peso = parseFloat(e.target.value) || 0;
    else if (field === 'reps') serie.reps = e.target.value;
  });

  // Botão check de série
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.serie-check');
    if (!btn) return;
    if (!state.currentWorkout) return;
    const idx = parseInt(btn.dataset.idx);
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    ex.series[idx].feito = !ex.series[idx].feito;
    renderSeries(ex);
  });

  function nextExercise() {
    if (!state.currentWorkout) return;
    // Inicia timer de descanso se a última série estiver completa
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const def = ex.exerciseObj;
    const todasFeitas = ex.series.every(s => s.feito && s.peso > 0);
    if (todasFeitas && state.currentExerciseIdx < state.currentWorkout.exercises.length - 1) {
      startRestTimer(def.descanso || 60);
    }
    state.currentExerciseIdx++;
    if (state.currentExerciseIdx >= state.currentWorkout.exercises.length) {
      finishWorkout();
    } else {
      renderCurrentExercise();
    }
  }

  function prevExercise() {
    if (state.currentExerciseIdx > 0) {
      state.currentExerciseIdx--;
      renderCurrentExercise();
    }
  }

  function finishWorkout() {
    if (!state.currentWorkout) return;
    stopRestTimer();
    // Salva no storage
    STORAGE.addWorkout({
      id: state.currentWorkout.id,
      date: state.currentWorkout.date,
      startedAt: state.currentWorkout.startedAt,
      finishedAt: new Date().toISOString(),
      divisionIndex: state.currentWorkout.divisionIndex,
      divisionName: state.currentWorkout.divisionName,
      exercises: state.currentWorkout.exercises.map(e => ({
        exerciseId: e.exerciseId,
        series: e.series,
        notes: e.notes
      }))
    });
    toast('Treino concluído! 💪');
    state.currentWorkout = null;
    state.currentExerciseIdx = 0;
    navigate('hoje');
  }

  // =============== TIMER DE DESCANSO ===============
  function startRestTimer(seconds) {
    stopRestTimer();
    state.restRemaining = seconds;
    const display = document.getElementById('rest-timer');
    display.style.display = 'flex';
    updateRestDisplay();
    state.restTimer = setInterval(() => {
      state.restRemaining--;
      updateRestDisplay();
      if (state.restRemaining <= 0) {
        stopRestTimer();
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        toast('Descanso finalizado! Vamos lá 💪');
      }
    }, 1000);
  }

  function updateRestDisplay() {
    const m = Math.floor(state.restRemaining / 60);
    const s = state.restRemaining % 60;
    document.getElementById('rest-timer-text').textContent =
      `${m}:${String(s).padStart(2, '0')}`;
  }

  function stopRestTimer() {
    if (state.restTimer) clearInterval(state.restTimer);
    state.restTimer = null;
    const display = document.getElementById('rest-timer');
    if (display) display.style.display = 'none';
  }

  function skipRest() {
    stopRestTimer();
  }

  // =============== TELA TREINOS ===============
  function renderTreinos() {
    const container = document.getElementById('treinos-list');
    if (!container || !state.division) return;
    container.innerHTML = '';
    state.division.forEach((day, idx) => {
      const card = document.createElement('div');
      card.className = 'treino-card';
      card.innerHTML = `
        <div class="treino-info">
          <h3>${day.nome}</h3>
          <p class="muted">${day.grupos.join(' • ')}</p>
        </div>
        <button class="btn btn-primary btn-sm" onclick="window.GymApp.startWorkoutByIndex(${idx})">Iniciar</button>
      `;
      container.appendChild(card);
    });
  }

  function startWorkoutByIndex(idx) {
    const day = { ...state.division[idx], divisionIndex: idx };
    startWorkout(day);
  }

  // =============== TELA HISTÓRICO ===============
  function renderHistorico() {
    const workouts = STORAGE.getWorkouts();
    const container = document.getElementById('historico-list');
    container.innerHTML = '';

    if (!workouts.length) {
      container.innerHTML = '<p class="muted center">Nenhum treino registrado ainda.</p>';
      return;
    }

    workouts.forEach(w => {
      const card = document.createElement('div');
      card.className = 'historico-card';
      const totalVolume = (w.exercises || []).reduce((acc, ex) => {
        return acc + ex.series.reduce((s, sr) => s + (sr.peso * (parseInt(sr.reps) || 0)), 0);
      }, 0);
      card.innerHTML = `
        <div class="historico-header">
          <h3>${w.divisionName}</h3>
          <span class="muted">${formatLongDate(w.date)}</span>
        </div>
        <div class="historico-stats">
          <div><strong>${w.exercises.length}</strong> exercícios</div>
          <div><strong>${Math.round(totalVolume)}</strong> kg volume</div>
        </div>
        <details>
          <summary>Ver detalhes</summary>
          <ul class="historico-exercicios">
            ${(w.exercises || []).map(ex => {
              const def = window.EXERCISES.find(e => e.id === ex.exerciseId);
              const nome = def ? def.nome : ex.exerciseId;
              return `<li>
                <strong>${nome}</strong>:
                ${ex.series.map(s => `${s.peso}kg x ${s.reps || '—'}`).join(' | ')}
              </li>`;
            }).join('')}
          </ul>
        </details>
        <button class="btn btn-ghost btn-sm" onclick="window.GymApp.deleteWorkoutConfirm('${w.id}')">Excluir</button>
      `;
      container.appendChild(card);
    });

    // Lista de exercícios para consulta
    renderExerciseList();
  }

  function deleteWorkoutConfirm(id) {
    if (confirm('Excluir este treino do histórico?')) {
      STORAGE.deleteWorkout(id);
      renderHistorico();
      toast('Treino excluído.');
    }
  }

  function renderExerciseList() {
    const container = document.getElementById('exercise-history-list');
    if (!container) return;
    container.innerHTML = '';
    const exercicios = window.EXERCISES;
    exercicios.forEach(ex => {
      const hist = STORAGE.getExerciseHistory(ex.id);
      if (!hist.length) return;
      const last = hist[0];
      const max = hist.reduce((acc, h) => {
        const m = h.series.reduce((a, s) => Math.max(a, s.peso || 0), 0);
        return Math.max(acc, m);
      }, 0);
      const div = document.createElement('div');
      div.className = 'exercise-history-card';
      div.innerHTML = `
        <div class="eh-header" onclick="this.parentElement.classList.toggle('open')">
          <div>
            <h4>${ex.nome}</h4>
            <p class="muted">${hist.length} sessões • Melhor: ${max}kg</p>
          </div>
          <span class="arrow">▾</span>
        </div>
        <div class="eh-content">
          <canvas id="chart-${ex.id}" height="180"></canvas>
          <table class="eh-table">
            <thead><tr><th>Data</th><th>Séries</th></tr></thead>
            <tbody>
              ${hist.map(h => `
                <tr>
                  <td>${formatLongDate(h.date)}</td>
                  <td>${h.series.map(s => `${s.peso}kg x ${s.reps || '—'}`).join('<br>')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      container.appendChild(div);
      // Renderiza gráfico após DOM montar
      setTimeout(() => CHARTS.renderWeightEvolution(`chart-${ex.id}`, hist), 50);
    });
  }

  // =============== ESTATÍSTICAS ===============
  function renderEstatisticas() {
    const workouts = STORAGE.getWorkouts();
    // Treinos realizados
    document.getElementById('stat-treinos').textContent = workouts.length;
    // Volume total
    const totalVolume = workouts.reduce((acc, w) => {
      return acc + (w.exercises || []).reduce((a, ex) => {
        return a + ex.series.reduce((s, sr) => s + (sr.peso * (parseInt(sr.reps) || 0)), 0);
      }, 0);
    }, 0);
    document.getElementById('stat-volume').textContent = Math.round(totalVolume).toLocaleString('pt-BR') + ' kg';
    // Grupo mais treinado
    const grupoCount = {};
    const exercicioCount = {};
    let cargaMaxima = 0;
    workouts.forEach(w => {
      (w.exercises || []).forEach(ex => {
        const def = window.EXERCISES.find(e => e.id === ex.exerciseId);
        if (def) {
          grupoCount[def.grupo] = (grupoCount[def.grupo] || 0) + 1;
          exercicioCount[def.nome] = (exercicioCount[def.nome] || 0) + 1;
        }
        ex.series.forEach(s => {
          if (s.peso > cargaMaxima) cargaMaxima = s.peso;
        });
      });
    });
    const grupoTop = Object.entries(grupoCount).sort((a, b) => b[1] - a[1])[0];
    const exTop = Object.entries(exercicioCount).sort((a, b) => b[1] - a[1])[0];
    document.getElementById('stat-grupo-top').textContent = grupoTop ? grupoTop[0] : '—';
    document.getElementById('stat-ex-top').textContent = exTop ? exTop[0] : '—';
    document.getElementById('stat-carga-max').textContent = cargaMaxima + ' kg';

    // Tempo total treinando (soma duração dos workouts)
    const totalTime = workouts.reduce((acc, w) => {
      if (!w.startedAt || !w.finishedAt) return acc;
      return acc + (new Date(w.finishedAt) - new Date(w.startedAt));
    }, 0);
    const horas = Math.floor(totalTime / 3600000);
    const minutos = Math.floor((totalTime % 3600000) / 60000);
    document.getElementById('stat-tempo').textContent = `${horas}h ${minutos}min`;

    // Gráficos
    setTimeout(() => {
      CHARTS.renderMonthlyWorkouts('chart-mensal', workouts);
      CHARTS.renderMuscleDistribution('chart-grupos', workouts);
    }, 50);
  }

  // =============== CALENDÁRIO ===============
  function renderCalendario() {
    const workouts = STORAGE.getWorkouts();
    const trainedDates = new Set(workouts.map(w => w.date));
    // Sequência atual
    let streak = 0;
    let cur = new Date();
    cur.setHours(0,0,0,0);
    while (trainedDates.has(cur.toISOString().split('T')[0])) {
      streak++;
      cur.setDate(cur.getDate() - 1);
    }
    // Melhor sequência
    const sortedDates = Array.from(trainedDates).sort();
    let best = 0, current = 0, prev = null;
    sortedDates.forEach(d => {
      const date = new Date(d);
      if (prev && (date - prev) === 86400000) current++;
      else current = 1;
      best = Math.max(best, current);
      prev = date;
    });
    // Treinos no mês
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const treinosMes = workouts.filter(w => w.date && w.date.startsWith(key)).length;
    document.getElementById('cal-treinos-mes').textContent = treinosMes;
    document.getElementById('cal-streak').textContent = streak;
    document.getElementById('cal-best').textContent = best;

    // Grid do mês
    const grid = document.getElementById('cal-grid');
    grid.innerHTML = '';
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Preenche espaços vazios
    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-day empty';
      grid.appendChild(empty);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const trained = trainedDates.has(dateStr);
      const isToday = dateStr === new Date().toISOString().split('T')[0];
      const div = document.createElement('div');
      div.className = 'cal-day' + (trained ? ' trained' : '') + (isToday ? ' today' : '');
      div.textContent = d;
      grid.appendChild(div);
    }
  }

  // =============== PERFIL ===============
  function renderPerfil() {
    if (!state.profile) return;
    document.getElementById('perfil-nome').textContent = state.profile.nome;
    document.getElementById('perfil-idade').textContent = state.profile.idade + ' anos';
    document.getElementById('perfil-altura').textContent = state.profile.altura + ' cm';
    document.getElementById('perfil-sexo').textContent = state.profile.sexo;
    document.getElementById('perfil-objetivo').value = state.profile.objetivo;
    document.getElementById('perfil-dias').value = state.profile.diasSemana;
    document.getElementById('perfil-peso').value = state.profile.peso;
    // Email do usuário
    const emailEl = document.getElementById('perfil-email');
    if (emailEl && auth && auth.currentUser) {
      emailEl.textContent = auth.currentUser.email;
    }
    // Peso log -> gráfico
    const log = STORAGE.getWeightLog();
    if (log.length > 0) {
      setTimeout(() => CHARTS.renderBodyWeight('chart-peso', log), 50);
    }
  }

  function saveProfile() {
    state.profile.objetivo = document.getElementById('perfil-objetivo').value;
    state.profile.diasSemana = parseInt(document.getElementById('perfil-dias').value);
    const novoPeso = parseFloat(document.getElementById('perfil-peso').value);
    if (novoPeso && novoPeso !== state.profile.peso) {
      state.profile.peso = novoPeso;
      STORAGE.addWeight(novoPeso);
    }
    STORAGE.setProfile(state.profile);
    toast('Perfil atualizado!');
    renderPerfil();
  }

  function addWeightFromUI() {
    const val = parseFloat(prompt('Digite seu peso atual (kg):'));
    if (val && val > 0) {
      STORAGE.addWeight(val);
      state.profile.peso = val;
      STORAGE.setProfile(state.profile);
      renderPerfil();
      toast('Peso registrado: ' + val + 'kg');
    }
  }

  // =============== EQUIPAMENTOS (TELA DE EDIÇÃO) ===============
  function renderEquipamentos() {
    const container = document.getElementById('equipamentos-edit-list');
    if (!container) return;
    container.innerHTML = '';
    const allEquipment = Array.from(new Set(window.EXERCISES.map(e => e.equipamento)));
    allEquipment.forEach(eq => {
      const has = state.equipment[eq];
      const div = document.createElement('div');
      div.className = 'eq-edit-item';
      div.innerHTML = `
        <div class="eq-edit-info">
          <div class="eq-edit-img">${getEquipmentImage(eq)}</div>
          <span>${eq}</span>
        </div>
        <div class="eq-toggle">
          <button class="${has !== false ? 'on' : ''}" onclick="window.GymApp.toggleEquipment('${eq}', true)">SIM</button>
          <button class="${has === false ? 'on' : ''}" onclick="window.GymApp.toggleEquipment('${eq}', false)">NÃO</button>
        </div>
      `;
      container.appendChild(div);
    });
  }

  function toggleEquipment(name, value) {
    STORAGE.setEquipmentItem(name, value);
    state.equipment[name] = value;
    renderEquipamentos();
  }

  // =============== BACKUP ===============
  function renderBackup() {
    // (a UI já está pronta no HTML)
  }

  function exportData() {
    const json = STORAGE.exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gymtracker-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('Backup exportado!');
  }

  function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const result = STORAGE.importBackup(evt.target.result);
        if (result.ok) {
          toast('Backup importado! Recarregando...');
          setTimeout(() => location.reload(), 1500);
        } else {
          toast('Erro: ' + result.message);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  function resetAll() {
    if (confirm('ATENÇÃO: Isso vai apagar TODOS os seus dados. Continuar?')) {
      STORAGE.reset();
      location.reload();
    }
  }

  // =============== UTILITÁRIOS ===============
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2500);
  }

  function formatLongDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
  }

  // =============== TROCAR EXERCÍCIO ===============
  function swapExercise() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const def = ex.exerciseObj;
    const currentId = def._originalId || def.id;

    // Busca exercícios similares pelo mapeamento
    const similarIds = window.SIMILAR_EXERCISES[currentId] || [];
    let alternatives = similarIds
      .map(id => window.EXERCISES.find(e => e.id === id))
      .filter(e => e && e.id !== currentId);

    // Se não há similares mapeados, busca por grupo muscular como fallback
    if (!alternatives.length) {
      alternatives = window.EXERCISES.filter(e =>
        e.grupo === def.grupo && e.id !== currentId
      ).slice(0, 6);
    }

    if (!alternatives.length) {
      toast('Nenhum alternativo encontrado.');
      return;
    }

    document.getElementById('swap-grupo').textContent = `${def.grupo} • ${def.equipamento}`;
    const list = document.getElementById('swap-list');
    list.innerHTML = '';

    alternatives.forEach(alt => {
      const temEq = state.equipment[alt.equipamento] !== false;
      const div = document.createElement('div');
      div.className = 'swap-item';
      div.innerHTML = `
        <div class="swap-item-img"><img src="${alt.imagem}" alt="${alt.nome}"></div>
        <div class="swap-item-info">
          <h4>${alt.nome}</h4>
          <p>${alt.equipamento} • ${alt.series}x${alt.reps}</p>
        </div>
        <span class="swap-item-eq">${temEq ? '✓' : '✗'}</span>
      `;
      div.onclick = () => confirmSwap(alt);
      list.appendChild(div);
    });

    document.getElementById('modal-swap').style.display = 'flex';
  }

  function confirmSwap(newExercise) {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const oldName = ex.exerciseObj.nome;

    // Substitui o exercício
    ex.exerciseObj = { ...newExercise, _substituidoPor: newExercise.nome, _originalId: newExercise.id };
    ex.exerciseId = newExercise.id;
    ex.series = criarSeriesVazias(newExercise.series || 3);

    closeSwapModal();
    renderCurrentExercise();
    toast(`Trocado: ${oldName} → ${newExercise.nome}`);
  }

  function closeSwapModal() {
    document.getElementById('modal-swap').style.display = 'none';
  }

  // =============== EQUIPAMENTO INDISPONÍVEL ===============
  function markEquipmentUnavailable() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const def = ex.exerciseObj;
    const eq = def.equipamento;

    if (eq === 'Peso corporal') {
      toast('Este exercício não usa equipamento.');
      return;
    }

    // Busca alternativas similares que não usam esse equipamento
    const currentId = def._originalId || def.id;
    const similarIds = window.SIMILAR_EXERCISES[currentId] || [];
    let alternatives = similarIds
      .map(id => window.EXERCISES.find(e => e.id === id))
      .filter(e => e && e.id !== currentId && e.equipamento !== eq);

    // Fallback: exercícios do mesmo grupo com equipamento diferente
    if (!alternatives.length) {
      alternatives = window.EXERCISES.filter(e =>
        e.grupo === def.grupo && e.id !== currentId && e.equipamento !== eq
      ).slice(0, 5);
    }

    document.getElementById('equip-nome').textContent = eq;
    const altContainer = document.getElementById('equip-alternatives');
    altContainer.innerHTML = '';

    if (alternatives.length) {
      const title = document.createElement('p');
      title.className = 'muted';
      title.textContent = `Alternativas similares:`;
      altContainer.appendChild(title);

      alternatives.forEach(alt => {
        const div = document.createElement('div');
        div.className = 'swap-item';
        div.innerHTML = `
          <div class="swap-item-img"><img src="${alt.imagem}" alt="${alt.nome}"></div>
          <div class="swap-item-info">
            <h4>${alt.nome}</h4>
            <p>${alt.equipamento} • ${alt.series}x${alt.reps}</p>
          </div>
        `;
        altContainer.appendChild(div);
      });
    } else {
      altContainer.innerHTML = '<p class="muted">Nenhuma alternativa encontrada.</p>';
    }

    document.getElementById('modal-equip').style.display = 'flex';
  }

  function confirmEquipmentUnavailable() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const eq = ex.exerciseObj.equipamento;

    // Marca equipamento como indisponível
    STORAGE.setEquipmentItem(eq, false);
    state.equipment[eq] = false;

    closeEquipModal();
    toast(`"${eq}" marcado como indisponível. Exercícios serão substituídos.`);
  }

  function closeEquipModal() {
    document.getElementById('modal-equip').style.display = 'none';
  }

  // =============== AUTENTICAÇÃO ===============
  function showLogin() {
    document.getElementById('auth-login').style.display = 'block';
    document.getElementById('auth-register').style.display = 'none';
  }

  function showRegister() {
    document.getElementById('auth-login').style.display = 'none';
    document.getElementById('auth-register').style.display = 'block';
  }

  async function login() {
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;

    if (!email || !password) {
      showToast('Preencha e-mail e senha');
      return;
    }

    try {
      await STORAGE.login(email, password);
      showToast('Login realizado!');
      init();
    } catch (e) {
      showToast('Erro: ' + getAuthErrorMessage(e.code));
    }
  }

  async function register() {
    const nome = document.getElementById('auth-nome').value.trim();
    const email = document.getElementById('auth-email-reg').value.trim();
    const password = document.getElementById('auth-password-reg').value;

    if (!nome || !email || !password) {
      showToast('Preencha todos os campos');
      return;
    }

    if (password.length < 6) {
      showToast('Senha deve ter no mínimo 6 caracteres');
      return;
    }

    try {
      await STORAGE.register(email, password, nome);
      showToast('Conta criada! Verifique seu e-mail.');
      showLogin();
    } catch (e) {
      showToast('Erro: ' + getAuthErrorMessage(e.code));
    }
  }

  async function forgotPassword() {
    const email = document.getElementById('auth-email').value.trim();
    if (!email) {
      showToast('Digite seu e-mail primeiro');
      return;
    }
    try {
      await STORAGE.resetPassword(email);
      showToast('E-mail de redefinição enviado!');
    } catch (e) {
      showToast('Erro: ' + getAuthErrorMessage(e.code));
    }
  }

  async function logout() {
    if (confirm('Tem certeza que deseja sair?')) {
      await STORAGE.logout();
      location.reload();
    }
  }

  function getAuthErrorMessage(code) {
    const messages = {
      'auth/user-not-found': 'Usuário não encontrado',
      'auth/wrong-password': 'Senha incorreta',
      'auth/email-already-in-use': 'E-mail já cadastrado',
      'auth/invalid-email': 'E-mail inválido',
      'auth/weak-password': 'Senha muito fraca',
      'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde.',
      'auth/invalid-credential': 'Credenciais inválidas'
    };
    return messages[code] || 'Erro desconhecido';
  }

  // =============== EXPORTAÇÃO PÚBLICA ===============
  // (algumas funções precisam ser chamadas via onclick)
  window.GymApp = {
    onboardingNext,
    onboardingPrev,
    generateDivision,
    finishOnboarding,
    answerEquipment,
    nextExercise,
    prevExercise,
    finishWorkout,
    skipRest,
    startWorkoutByIndex,
    deleteWorkoutConfirm,
    saveProfile,
    addWeightFromUI,
    toggleEquipment,
    exportData,
    importData,
    resetAll,
    swapExercise,
    closeSwapModal,
    markEquipmentUnavailable,
    confirmEquipmentUnavailable,
    closeEquipModal,
    login,
    register,
    logout,
    showLogin,
    showRegister,
    forgotPassword
  };

})();
