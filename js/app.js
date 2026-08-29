/**
 * APP.JS - GymTracker (Personal Trainer Digital)
 * -----------------------------------------------
 * Controlador principal.
 *
 * Dependências globais (carregadas antes deste arquivo no index.html):
 *  window.GYM (utils), window.STORAGE, window.EXERCISES, window.DIVISIONS,
 *  window.GROUP_ALIASES, window.EQUIPMENT_SUBSTITUTIONS, window.SIMILAR_EXERCISES,
 *  window.CHARTS, Chart (Chart.js)
 */

(() => {
  'use strict';

  const U = window.GYM;

  // =============== ESTADO ===============
  const state = {
    profile: null,
    division: null,        // { dias: [...], daysPerWeek, createdAt, workoutsCompleted }
    equipment: {},
    prefs: {},
    currentWorkout: null,
    currentExerciseIdx: 0,
    // Timer de descanso baseado em instante-alvo, não em contador decrescente:
    // setInterval é estrangulado em aba oculta e congela com a tela apagada.
    restEndsAt: null,
    restTotal: 0,
    restInterval: null,
    workoutStartedAt: null,
    workoutInterval: null,
    wakeLock: null,
    calAno: null,
    calMes: null,
    swAguardando: null
  };

  // =============== INICIALIZAÇÃO ===============
  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    await STORAGE.init();

    if (!STORAGE.isLoggedIn()) {
      mostrarTela('auth');
      esconderCarregando();
      return;
    }

    state.profile = STORAGE.getProfile();
    state.division = STORAGE.getDivision();
    state.equipment = STORAGE.getEquipment();
    state.prefs = STORAGE.getPreferences();

    configurarNavegacao();
    configurarIndicadorSync();
    esconderCarregando();

    // Onboarding incompleto (inclusive quem acabou de se cadastrar): o app
    // levava essa pessoa para "Hoje" sem divisão nenhuma e ela ficava presa
    // num "Dia de descanso" permanente, sem caminho de volta.
    if (!STORAGE.onboardingCompleto()) {
      onboardingData = { ...(state.profile || {}) };
      navegar('onboarding');
      mostrarPassoOnboarding(state.profile && state.profile.nome ? 1 : 0);
      preencherOnboarding();
      window.addEventListener('hashchange', tratarRota);
      return;
    }

    window.addEventListener('hashchange', tratarRota);

    const sessao = STORAGE.lerSessao();
    if (sessao) {
      mostrarRetomarTreino(sessao);
    }

    if (!location.hash || location.hash === '#onboarding') location.hash = 'hoje';
    tratarRota();
  }

  function esconderCarregando() {
    const el = document.getElementById('auth-loading');
    if (el) el.style.display = 'none';
  }

  function mostrarTela(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const tela = document.getElementById(`screen-${id}`);
    if (tela) tela.classList.add('active');
  }

  // =============== ROTEAMENTO ===============
  const TELAS_SEM_NAV = ['auth', 'onboarding', 'treino-em-andamento', 'equipamentos-onboarding'];

  function tratarRota() {
    const hash = location.hash.replace('#', '') || 'hoje';

    // Sair do treino pela navegação inferior não pode descartar a sessão em
    // silêncio: ela fica salva e o usuário pode voltar pelo banner.
    if (state.currentWorkout && hash !== 'treino-em-andamento') {
      persistirSessao();
    }

    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const tela = document.getElementById(`screen-${hash}`);
    if (tela) {
      tela.classList.add('active');
      window.scrollTo(0, 0);
      aoEntrarNaTela(hash);
    } else {
      location.hash = 'hoje';
      return;
    }

    document.querySelectorAll('.nav-item').forEach(n => {
      n.classList.toggle('active', n.dataset.target === hash);
    });
    const nav = document.querySelector('.bottom-nav');
    if (nav) nav.style.display = TELAS_SEM_NAV.includes(hash) ? 'none' : '';
  }

  function navegar(alvo) {
    if (location.hash === '#' + alvo) tratarRota();
    else location.hash = alvo;
  }

  function aoEntrarNaTela(nome) {
    switch (nome) {
      case 'hoje': renderHoje(); break;
      case 'treinos': renderTreinos(); break;
      case 'exercicios': renderBuscaExercicios(); break;
      case 'historico': renderHistorico(); break;
      case 'estatisticas': renderEstatisticas(); break;
      case 'perfil': renderPerfil(); break;
      case 'calendario': renderCalendario(); break;
      case 'medidas': renderMedidas(); break;
      case 'equipamentos': renderEquipamentos(); break;
      case 'backup': renderBackup(); break;
      case 'treino-em-andamento':
        if (!state.currentWorkout) { navegar('hoje'); return; }
        renderExercicioAtual();
        break;
    }
  }

  function configurarNavegacao() {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        navegar(item.dataset.target);
      });
    });
  }

  // =============== INDICADOR DE SINCRONIZAÇÃO ===============
  // Antes, uma escrita que falhava virava só um console.warn. O usuário
  // continuava treinando achando que estava tudo salvo.
  function configurarIndicadorSync() {
    STORAGE.onSync(pintarSync);
    pintarSync(STORAGE.estadoSync());
  }

  function pintarSync(estado) {
    const el = document.getElementById('sync-badge');
    if (!el) return;
    if (!estado.online) {
      el.textContent = '○ Offline';
      el.className = 'sync-badge offline';
      el.title = 'Sem conexão. Seus treinos ficam salvos no aparelho.';
    } else if (estado.pendentes > 0) {
      el.textContent = `↑ ${estado.pendentes} pendente${estado.pendentes > 1 ? 's' : ''}`;
      el.className = 'sync-badge pendente';
      el.title = 'Alguns dados ainda não subiram para a nuvem.';
    } else if (estado.autenticado) {
      el.textContent = '✓ Sincronizado';
      el.className = 'sync-badge ok';
      el.title = 'Tudo salvo na nuvem.';
    } else {
      el.textContent = '○ Só neste aparelho';
      el.className = 'sync-badge offline';
      el.title = 'Entre na sua conta para salvar na nuvem.';
    }
  }

  // =============== ONBOARDING ===============
  let onboardingData = {};
  let onbEquipQueue = [];
  let onbEquipIdx = 0;

  const PASSO_EQUIPAMENTOS = 5;
  const PASSO_FINAL = 6;

  function mostrarPassoOnboarding(passo) {
    document.querySelectorAll('.onboarding-step').forEach(s => s.classList.remove('active'));
    const el = document.getElementById(`onb-${passo}`);
    if (el) el.classList.add('active');
    const barra = document.getElementById('onb-progresso');
    if (barra) barra.style.width = `${(passo / PASSO_FINAL) * 100}%`;
  }

  function preencherOnboarding() {
    document.querySelectorAll('[data-field]').forEach(el => {
      if (el.closest('#screen-onboarding') && onboardingData[el.dataset.field] != null) {
        el.value = onboardingData[el.dataset.field];
      }
    });
  }

  function onboardingNext(passo) {
    if (passo === 0 && !String(onboardingData.nome || '').trim()) {
      return toast('Digite seu nome.');
    }
    if (passo === 1) {
      const { idade, altura, peso } = onboardingData;
      if (!idade || !altura || !peso) return toast('Preencha todos os campos.');
      if (idade < 12 || idade > 100) return toast('Idade fora do esperado (12 a 100).');
      if (altura < 100 || altura > 250) return toast('Altura em centímetros, entre 100 e 250.');
      if (peso < 30 || peso > 300) return toast('Peso entre 30 e 300 kg.');
    }
    if (passo === 2 && !onboardingData.objetivo) return toast('Escolha um objetivo.');
    if (passo === 3 && !onboardingData.diasSemana) return toast('Escolha quantos dias por semana.');
    if (passo === 4 && !state.division) return toast('Gere a divisão primeiro.');

    if (passo === 4) {
      iniciarEquipamentosOnboarding();
      mostrarPassoOnboarding(PASSO_EQUIPAMENTOS);
      return;
    }
    mostrarPassoOnboarding(passo + 1);
  }

  function onboardingPrev(passo) {
    mostrarPassoOnboarding(Math.max(0, passo - 1));
  }

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.dataset.field || !t.closest('#screen-onboarding')) return;
    onboardingData[t.dataset.field] = t.value;
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-onb-option]');
    if (!btn) return;
    onboardingData[btn.dataset.onbField] = btn.dataset.onbOption;
    btn.parentElement.querySelectorAll('[data-onb-option]').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
  });

  function generateDivision() {
    const dias = parseInt(onboardingData.diasSemana, 10);
    if (!dias || !DIVISIONS[dias]) return toast('Escolha um número de dias válido.');
    state.division = montarDivisao(dias);
    renderEditorDivisao();
    mostrarPassoOnboarding(4);
  }

  /**
   * A divisão é um OBJETO, não um array com propriedades anexadas.
   * JSON.stringify de um array descarta propriedades não numéricas — era assim
   * que daysPerWeek, createdAt e workoutsCompleted sumiam antes de chegar ao disco.
   */
  function montarDivisao(dias) {
    return {
      dias: JSON.parse(JSON.stringify(DIVISIONS[dias])).map(d => ({ ...d, sessoes: 0 })),
      daysPerWeek: dias,
      createdAt: new Date().toISOString(),
      workoutsCompleted: 0
    };
  }

  function renderEditorDivisao() {
    const cont = document.getElementById('division-editor');
    if (!cont || !state.division) return;
    cont.innerHTML = state.division.dias.map((dia, idx) => `
      <div class="division-item">
        <div class="division-header">
          <span class="division-day">Dia ${idx + 1}</span>
          <input type="text" class="division-name" value="${U.esc(dia.nome)}" data-idx="${idx}"
                 aria-label="Nome do dia ${idx + 1}" maxlength="40">
        </div>
        <div class="division-groups">
          ${dia.grupos.map(g => `<span class="group-chip">${U.esc(g)}</span>`).join('')}
        </div>
      </div>
    `).join('');
  }

  document.addEventListener('input', (e) => {
    if (!e.target.classList || !e.target.classList.contains('division-name')) return;
    const idx = parseInt(e.target.dataset.idx, 10);
    if (state.division && state.division.dias[idx]) {
      state.division.dias[idx].nome = e.target.value;
    }
  });

  /**
   * A entrevista de equipamentos passou para o onboarding.
   * Antes ela aparecia no pior momento possível: quando a pessoa apertava
   * "Iniciar treino", já dentro da academia.
   */
  function iniciarEquipamentosOnboarding() {
    const usados = new Map();
    state.division.dias.forEach(dia => {
      sugerirExerciciosParaDia(dia, 0, true).forEach(ex => {
        if (!usados.has(ex.equipamento)) usados.set(ex.equipamento, ex);
      });
    });
    onbEquipQueue = Array.from(usados.values());
    onbEquipIdx = 0;
    renderPerguntaEquipamento();
  }

  function renderPerguntaEquipamento() {
    const slot = document.getElementById('onb-eq-question');
    if (!slot) return;

    if (onbEquipIdx >= onbEquipQueue.length) {
      mostrarPassoOnboarding(PASSO_FINAL);
      const resumo = document.getElementById('onb-resumo');
      if (resumo && state.division) {
        const temEq = Object.values(state.equipment).filter(v => v === true).length;
        resumo.innerHTML = `
          <p><strong>${U.esc(onboardingData.nome || '')}</strong>, seu plano está pronto:</p>
          <ul class="tight">
            <li><strong>${state.division.dias.length} treinos</strong> por semana</li>
            <li>Objetivo: <strong>${U.esc(onboardingData.objetivo || '—')}</strong></li>
            <li><strong>${temEq} equipamentos</strong> disponíveis na sua academia</li>
          </ul>
          <p class="muted">Dá para mudar tudo isso depois, no Perfil.</p>`;
      }
      return;
    }

    const ex = onbEquipQueue[onbEquipIdx];
    slot.innerHTML = `
      <div class="eq-card">
        <p class="eq-contador">${onbEquipIdx + 1} de ${onbEquipQueue.length}</p>
        <div class="eq-image">${imagemEquipamento(ex.equipamento)}</div>
        <h2 class="eq-name">${U.esc(ex.equipamento)}</h2>
        <p class="muted">Sua academia tem?</p>
        <div class="eq-buttons">
          <button class="btn btn-primary" onclick="window.GymApp.responderEquipamento(true)">Tem</button>
          <button class="btn btn-secondary" onclick="window.GymApp.responderEquipamento(false)">Não tem</button>
        </div>
        <button class="btn btn-link btn-sm" onclick="window.GymApp.responderEquipamento(null)">Não sei / pular</button>
      </div>`;
  }

  function responderEquipamento(tem) {
    const ex = onbEquipQueue[onbEquipIdx];
    if (tem !== null) {
      STORAGE.setEquipmentItem(ex.equipamento, tem);
      state.equipment[ex.equipamento] = tem;
    }
    onbEquipIdx++;
    renderPerguntaEquipamento();
  }

  function finishOnboarding() {
    state.profile = {
      ...(state.profile || {}),
      nome: String(onboardingData.nome || '').trim(),
      idade: parseInt(onboardingData.idade, 10),
      sexo: onboardingData.sexo || 'não informado',
      altura: parseFloat(onboardingData.altura),
      peso: parseFloat(onboardingData.peso),
      objetivo: onboardingData.objetivo,
      diasSemana: parseInt(onboardingData.diasSemana, 10),
      createdAt: (state.profile && state.profile.createdAt) || new Date().toISOString(),
      onboardingCompleto: true
    };
    STORAGE.setProfile(state.profile);
    STORAGE.setDivision(state.division);
    STORAGE.addWeight(state.profile.peso);
    configurarNavegacao();
    toast(`Bem-vindo, ${state.profile.nome.split(' ')[0]}!`);
    navegar('hoje');
  }

  // =============== TELA "HOJE" ===============
  function renderHoje() {
    if (!state.profile) return;

    const hora = new Date().getHours();
    const saudacao = hora < 12 ? 'Bom dia' : (hora < 18 ? 'Boa tarde' : 'Boa noite');
    texto('hoje-saudacao', `${saudacao}, ${String(state.profile.nome || '').split(' ')[0]}`);
    texto('hoje-data', U.formatarExtenso());

    const treinoHoje = getTreinoDoDia();
    const btn = document.getElementById('btn-iniciar-treino');

    if (treinoHoje) {
      texto('hoje-treino-nome', treinoHoje.nome);
      const exercicios = sugerirExerciciosParaDia(treinoHoje, treinoHoje.sessoes || 0);
      texto('hoje-qtd-exercicios', exercicios.length);
      const minutos = exercicios.reduce((acc, e) => acc + (e.series * ((e.descanso || 60) / 60 + 0.8) + 1), 0);
      texto('hoje-tempo', `~${Math.round(minutos)} min`);
      texto('hoje-foco', treinoHoje.grupos.slice(0, 2).join(' + '));
      btn.disabled = false;
      btn.textContent = 'INICIAR TREINO';
      btn.onclick = () => iniciarTreino(treinoHoje);
    } else {
      texto('hoje-treino-nome', 'Descanso');
      texto('hoje-qtd-exercicios', '0');
      texto('hoje-tempo', '0 min');
      texto('hoje-foco', 'Recuperação');
      btn.disabled = false;
      btn.textContent = 'TREINAR MESMO ASSIM';
      btn.onclick = () => navegar('treinos');
    }

    const treinos = STORAGE.getWorkouts();
    const ultimo = treinos[0];
    const elUltimo = document.getElementById('hoje-ultimo-treino');
    if (ultimo) {
      const dias = U.diffDias(U.hoje(), ultimo.date);
      const quando = dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
      elUltimo.innerHTML = `<strong>${U.esc(ultimo.divisionName)}</strong><br>
        <span class="muted">${U.esc(U.formatarLongo(ultimo.date))} • ${quando}</span>`;
    } else {
      elUltimo.innerHTML = '<span class="muted">Nenhum treino registrado ainda.</span>';
    }

    renderSequencia();
    renderAvisoEstagnacao();
  }

  /**
   * Streak semanal em vez de diário.
   * A contagem diária antiga zerava toda manhã (começava em "hoje", e antes de
   * treinar hoje o laço parava na primeira iteração). Pior: num plano de 4x por
   * semana, uma sequência diária é matematicamente impossível de manter.
   */
  function renderSequencia() {
    const treinos = STORAGE.getWorkouts();
    const meta = (state.division && state.division.daysPerWeek) || 3;

    const porSemana = {};
    treinos.forEach(w => {
      const k = U.chaveSemana(w.date);
      porSemana[k] = (porSemana[k] || 0) + 1;
    });

    let semanas = 0;
    const cursor = new Date();
    const semanaAtual = U.chaveSemana(U.hoje());
    for (let i = 0; i < 260; i++) {
      const chave = U.chaveSemana(U.chaveData(cursor));
      const feitos = porSemana[chave] || 0;
      if (feitos >= meta) semanas++;
      else if (chave !== semanaAtual) break;
      cursor.setDate(cursor.getDate() - 7);
    }

    texto('hoje-streak', semanas);
    const naSemana = porSemana[semanaAtual] || 0;
    texto('hoje-streak-label', semanas === 1 ? 'semana na meta' : 'semanas na meta');
    const detalhe = document.getElementById('hoje-semana-atual');
    if (detalhe) {
      detalhe.textContent = `${naSemana} de ${meta} treinos nesta semana`;
      const barra = document.getElementById('hoje-semana-barra');
      if (barra) barra.style.width = `${Math.min(100, (naSemana / meta) * 100)}%`;
    }
  }

  /** Avisa quando um exercício não sai do lugar há 3 sessões. */
  function renderAvisoEstagnacao() {
    const el = document.getElementById('hoje-estagnacao');
    if (!el) return;
    const treinos = STORAGE.getWorkouts();
    if (treinos.length < 6) { el.style.display = 'none'; return; }

    const vistos = new Set();
    for (const w of treinos.slice(0, 12)) {
      for (const ex of (w.exercises || [])) {
        if (vistos.has(ex.exerciseId)) continue;
        vistos.add(ex.exerciseId);
        const hist = STORAGE.getExerciseHistory(ex.exerciseId);
        const estag = U.detectarEstagnacao(hist, 3);
        if (estag) {
          const def = window.EXERCISES.find(e => e.id === ex.exerciseId);
          if (!def) continue;
          el.style.display = 'block';
          el.innerHTML = `
            <h3>📉 Atenção: ${U.esc(def.nome)}</h3>
            <p>Você está em <strong>${estag.peso}kg</strong> há ${estag.sessoes} sessões seguidas.
            Vale trocar o exercício ou baixar 10% por uma semana antes de tentar subir de novo.</p>`;
          return;
        }
      }
    }
    el.style.display = 'none';
  }

  function getTreinoDoDia() {
    if (!state.division || !state.division.dias.length) return null;
    const dias = state.division.dias;
    const treinos = STORAGE.getWorkouts();
    const ultimo = treinos[0];

    let idx = 0;
    if (ultimo) {
      const desde = U.diffDias(U.hoje(), ultimo.date);
      // Passou tempo demais: recomeça a divisão do início em vez de deixar
      // o usuário no meio de um ciclo antigo.
      if (desde >= 7) idx = 0;
      else idx = ((ultimo.divisionIndex ?? -1) + 1) % dias.length;
    }
    return { ...dias[idx], divisionIndex: idx };
  }

  // =============== SELEÇÃO DE EXERCÍCIOS ===============
  // Dia com 2 ou 3 grupos tem um músculo principal claro; dia com 4 ou mais é
  // full body e pede distribuição mais plana.
  const PESOS_FOCADO = [3, 2.2, 1.6];
  const PESOS_AMPLO = [1.6, 1.4, 1.2, 1, 1, 1];

  /**
   * Monta o treino distribuindo os slots ENTRE os grupos do dia.
   *
   * O algoritmo antigo jogava todos os exercícios dos grupos num balde único,
   * ordenava só por "tenho o aparelho" e cortava os 8 primeiros. Como o sort é
   * estável e o banco está agrupado por músculo, saíam sempre 8 exercícios do
   * mesmo grupo: "Costas + Bíceps" virava 8 de costas e zero de bíceps.
   *
   * Aqui cada grupo recebe uma cota mínima de 1 e o resto é dividido por peso.
   * Dentro do grupo, o primeiro slot é sempre o composto principal disponível
   * (âncora fixa para progressão de carga) e os acessórios giram a cada sessão.
   */
  function sugerirExerciciosParaDia(dia, sessao = 0, ignorarEquipamento = false) {
    const grupos = expandirGrupos(dia.grupos);
    if (!grupos.length) return [];

    const total = Math.min(8, Math.max(5, grupos.length + 4));
    const cotas = distribuirCotas(grupos, total);

    const escolhidos = [];
    const usados = new Set();

    grupos.forEach((grupo, gi) => {
      const pool = poolDoGrupo(grupo, ignorarEquipamento);
      if (!pool.length) return;

      const cota = Math.min(cotas[gi], pool.length);
      if (cota <= 0) return;

      // Âncora: o composto mais pesado disponível, estável entre sessões.
      const ancora = pool[0];
      if (!usados.has(ancora.id)) {
        escolhidos.push({ ex: ancora, grupo, ordem: gi });
        usados.add(ancora.id);
      }

      // Acessórios: janela deslizante que anda uma posição por sessão.
      const resto = pool.slice(1).filter(e => !usados.has(e.id));
      const quantos = cota - 1;
      if (quantos > 0 && resto.length) {
        const inicio = (sessao * quantos) % resto.length;
        for (let i = 0; i < quantos; i++) {
          const cand = resto[(inicio + i) % resto.length];
          if (!cand || usados.has(cand.id)) continue;
          escolhidos.push({ ex: cand, grupo, ordem: gi });
          usados.add(cand.id);
        }
      }
    });

    // Compostos primeiro dentro de cada grupo, grupos na ordem declarada do dia.
    escolhidos.sort((a, b) => (a.ordem - b.ordem) || ((b.ex.descanso || 0) - (a.ex.descanso || 0)));
    return escolhidos.map(e => e.ex);
  }

  function expandirGrupos(grupos) {
    const saida = [];
    (grupos || []).forEach(g => {
      const alias = GROUP_ALIASES[g];
      const lista = Array.isArray(alias) ? alias : (alias ? [alias] : []);
      lista.forEach(a => { if (!saida.includes(a)) saida.push(a); });
    });
    return saida;
  }

  function distribuirCotas(grupos, total) {
    const curva = grupos.length >= 4 ? PESOS_AMPLO : PESOS_FOCADO;
    const pesos = grupos.map((_, i) => curva[i] || 1);
    const soma = pesos.reduce((a, b) => a + b, 0);
    // Todo grupo recebe pelo menos 1 — era exatamente esse mínimo que faltava.
    const cotas = pesos.map(p => Math.max(1, Math.round((total * p) / soma)));

    let atual = cotas.reduce((a, b) => a + b, 0);
    while (atual > total) {
      const i = cotas.indexOf(Math.max(...cotas));
      if (cotas[i] <= 1) break;
      cotas[i]--; atual--;
    }
    while (atual < total) {
      const i = cotas.indexOf(Math.min(...cotas));
      cotas[i]++; atual++;
    }
    return cotas;
  }

  /**
   * Exercícios do grupo, compostos primeiro.
   * O descanso é um bom proxy para "composto" (90-120s) vs "isolado" (45-60s),
   * mas sozinho ele promove levantamentos olímpicos: Clean e Snatch estão
   * catalogados como "Ombros" com 120s e viravam o exercício principal do dia
   * de ombro de um iniciante. O nível corrige isso.
   */
  function poolDoGrupo(grupo, ignorarEquipamento) {
    let pool = window.EXERCISES.filter(e => e.grupo === grupo);
    if (!ignorarEquipamento) {
      const disponiveis = pool.filter(e => state.equipment[e.equipamento] !== false);
      if (disponiveis.length >= 2) pool = disponiveis;
    }
    const experiente = totalDeTreinos() >= 40;
    return pool.slice().sort((a, b) => pontuacao(b, experiente) - pontuacao(a, experiente));
  }

  function pontuacao(ex, experiente) {
    let s = ex.descanso || 60;
    if (ex.nivel === 'avancado') s -= experiente ? 40 : 70;
    return s;
  }

  function totalDeTreinos() {
    return (state.division && state.division.workoutsCompleted) || STORAGE.getWorkouts().length;
  }

  // =============== ÁUDIO ===============
  let audioCtx = null;

  function beep(freq = 880, dur = 0.15, tipo = 'sine') {
    if (state.prefs.restTimerSound === false) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = tipo;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + dur);
    } catch (e) { /* áudio é enfeite, nunca derruba o treino */ }
  }

  function somFimDescanso() {
    beep(587.33, 0.12);
    setTimeout(() => beep(739.99, 0.12), 120);
    setTimeout(() => beep(880.00, 0.35), 240);
  }

  function somRecorde() {
    beep(523.25, 0.1);
    setTimeout(() => beep(659.25, 0.1), 100);
    setTimeout(() => beep(783.99, 0.1), 200);
    setTimeout(() => beep(1046.50, 0.4), 300);
  }

  function somFimTreino() {
    beep(392.00, 0.14);
    setTimeout(() => beep(523.25, 0.14), 140);
    setTimeout(() => beep(659.25, 0.5), 300);
  }

  function vibrar(padrao) {
    if (state.prefs.restTimerVibrate === false) return;
    if (navigator.vibrate) { try { navigator.vibrate(padrao); } catch (e) {} }
  }

  // =============== TELA ACESA ===============
  // Sem isto a tela apaga entre as séries e a pessoa desbloqueia o celular
  // umas 30 vezes por sessão, com a mão suja de magnésio.
  async function manterTelaAcesa() {
    if (state.prefs.manterTelaAcesa === false) return;
    if (!('wakeLock' in navigator)) return;
    try {
      state.wakeLock = await navigator.wakeLock.request('screen');
      state.wakeLock.addEventListener('release', () => { state.wakeLock = null; });
    } catch (e) { /* negado pelo sistema: segue sem */ }
  }

  function liberarTela() {
    if (state.wakeLock) {
      try { state.wakeLock.release(); } catch (e) {}
      state.wakeLock = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (state.currentWorkout) manterTelaAcesa();
      // Timers baseados em instante-alvo: ao voltar, só recalcular.
      if (state.restEndsAt) atualizarDescanso();
      if (state.workoutStartedAt) atualizarCronometro();
    }
  });

  // =============== EXECUÇÃO DO TREINO ===============
  function iniciarTreino(dia) {
    const sessao = dia.sessoes || 0;
    const exercicios = sugerirExerciciosParaDia(dia, sessao);
    if (!exercicios.length) return toast('Nenhum exercício encontrado para este treino.');

    state.currentWorkout = montarSessao(dia, exercicios);
    state.currentExerciseIdx = 0;
    iniciarCronometro();
    manterTelaAcesa();
    persistirSessao();
    navegar('treino-em-andamento');
  }

  /**
   * Montagem da sessão. Antes este bloco existia duplicado em dois lugares,
   * palavra por palavra — qualquer correção precisava ser feita nos dois.
   */
  function montarSessao(dia, exercicios) {
    const finais = exercicios.map(ex => aplicarSubstituicao(ex));
    return {
      id: STORAGE.generateUUID(),
      date: U.hoje(),
      startedAt: new Date().toISOString(),
      divisionIndex: dia.divisionIndex,
      divisionName: dia.nome,
      exercises: finais.map(ex => ({
        exerciseId: ex.id,
        exerciseIdPlanejado: ex._originalId || ex.id,
        exerciseObj: ex,
        series: criarSeriesVazias(ex.series || 3),
        notes: '',
        pulado: false
      }))
    };
  }

  /**
   * Substituição de verdade. Antes o código fazia `{ ...ex, _substituidoPor }`,
   * ou seja: mantinha o exercício ORIGINAL e só colava um rótulo por cima.
   * A tela mostrava nome, foto e equipamento do exercício que a pessoa acabara
   * de dizer que não conseguia fazer.
   */
  function aplicarSubstituicao(ex) {
    if (state.equipment[ex.equipamento] !== false) return ex;
    const sub = acharSubstituto(ex);
    if (!sub) return ex;
    return { ...sub, _substituiu: ex.nome, _originalId: ex.id };
  }

  function criarSeriesVazias(n) {
    return Array.from({ length: n }, (_, i) => ({
      idx: i, peso: 0, reps: '', feito: false, aquecimento: false
    }));
  }

  function acharSubstituto(exercicio) {
    const similares = (window.SIMILAR_EXERCISES[exercicio.id] || [])
      .map(id => window.EXERCISES.find(e => e.id === id))
      .filter(e => e && state.equipment[e.equipamento] !== false);
    if (similares.length) return similares[0];

    const ordem = EQUIPMENT_SUBSTITUTIONS[exercicio.equipamento] || [];
    for (const eqAlt of ordem) {
      if (state.equipment[eqAlt] === false) continue;
      const alt = window.EXERCISES.find(e =>
        e.grupo === exercicio.grupo && e.equipamento === eqAlt && e.id !== exercicio.id
      );
      if (alt) return alt;
    }
    return window.EXERCISES.find(e =>
      e.grupo === exercicio.grupo && e.id !== exercicio.id &&
      state.equipment[e.equipamento] !== false
    ) || null;
  }

  // ---------- Persistência da sessão ----------
  // A sessão só existia em memória: bloquear o celular ou o navegador
  // descartar a aba (rotina no Android) apagava a hora de treino inteira.
  function persistirSessao() {
    if (!state.currentWorkout) return;
    STORAGE.salvarSessao({
      ...state.currentWorkout,
      _idx: state.currentExerciseIdx,
      _startedAtMs: state.workoutStartedAt
    });
  }

  function mostrarRetomarTreino(sessao) {
    const banner = document.getElementById('retomar-banner');
    if (!banner) return;
    const min = Math.round((Date.now() - (sessao._startedAtMs || Date.now())) / 60000);
    banner.innerHTML = `
      <div class="retomar-info">
        <strong>Treino em andamento</strong>
        <span class="muted">${U.esc(sessao.divisionName || '')} • começou há ${min} min</span>
      </div>
      <div class="retomar-btns">
        <button class="btn btn-primary btn-sm" onclick="window.GymApp.retomarTreino()">Retomar</button>
        <button class="btn btn-ghost btn-sm" onclick="window.GymApp.descartarSessaoSalva()">Descartar</button>
      </div>`;
    banner.style.display = 'flex';
  }

  function retomarTreino() {
    const sessao = STORAGE.lerSessao();
    if (!sessao) return toast('A sessão expirou.');
    state.currentWorkout = sessao;
    state.currentExerciseIdx = sessao._idx || 0;
    state.workoutStartedAt = sessao._startedAtMs || Date.now();
    // exerciseObj não sobrevive bem ao JSON quando o banco muda: revalida.
    state.currentWorkout.exercises.forEach(e => {
      if (!e.exerciseObj || !e.exerciseObj.nome) {
        e.exerciseObj = window.EXERCISES.find(x => x.id === e.exerciseId) || e.exerciseObj;
      }
    });
    esconderBannerRetomar();
    iniciarCronometro(state.workoutStartedAt);
    manterTelaAcesa();
    navegar('treino-em-andamento');
    toast('Treino retomado!');
  }

  function descartarSessaoSalva() {
    if (!confirm('Descartar o treino em andamento? O que foi feito não será salvo.')) return;
    STORAGE.limparSessao();
    esconderBannerRetomar();
    toast('Treino descartado.');
  }

  function esconderBannerRetomar() {
    const b = document.getElementById('retomar-banner');
    if (b) b.style.display = 'none';
  }

  // =============== CRONÔMETRO DO TREINO ===============
  function iniciarCronometro(desde) {
    pararCronometro();
    state.workoutStartedAt = desde || Date.now();
    atualizarCronometro();
    state.workoutInterval = setInterval(atualizarCronometro, 1000);
  }

  function pararCronometro() {
    if (state.workoutInterval) clearInterval(state.workoutInterval);
    state.workoutInterval = null;
  }

  function atualizarCronometro() {
    const el = document.getElementById('workout-elapsed-time');
    if (!el || !state.workoutStartedAt) return;
    el.textContent = U.formatarRelogio((Date.now() - state.workoutStartedAt) / 1000);
  }

  function descartarTreinoConfirm() {
    if (!state.currentWorkout) return;
    if (!confirm('Descartar o treino em andamento? O progresso desta sessão não será salvo.')) return;
    pararDescanso();
    pararCronometro();
    liberarTela();
    STORAGE.limparSessao();
    state.currentWorkout = null;
    state.currentExerciseIdx = 0;
    navegar('hoje');
    toast('Treino descartado.');
  }

  window.addEventListener('beforeunload', (e) => {
    if (state.currentWorkout) {
      persistirSessao();
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // =============== RENDER DO EXERCÍCIO ===============
  function renderExercicioAtual() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    if (!ex) return finalizarTreino();
    const def = ex.exerciseObj;

    texto('ex-nome', def.nome);
    texto('ex-grupo', def.grupo);

    const elSub = document.getElementById('ex-substituicao');
    if (def._substituiu) {
      elSub.textContent = `No lugar de: ${def._substituiu} (você não tem o aparelho)`;
      elSub.style.display = 'block';
    } else {
      elSub.style.display = 'none';
    }

    const img = document.getElementById('ex-imagem');
    img.src = def.imagem;
    img.alt = def.nome;
    img.onerror = () => {
      img.onerror = null;
      img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgGenerico(def.nome));
    };

    const detalhes = document.getElementById('ex-video-details');
    const iframe = document.getElementById('ex-video');
    if (detalhes && iframe) {
      iframe.src = detalhes.open ? def.video : '';
      detalhes.ontoggle = () => { iframe.src = detalhes.open ? def.video : ''; };
    }

    texto('ex-descricao', def.descricao);
    texto('ex-erros', def.erros);
    texto('ex-dicas', def.dicas);
    texto('ex-equipamento', def.equipamento);
    texto('ex-descanso', (def.descanso || 60) + 's');

    renderSeries(ex);

    const total = state.currentWorkout.exercises.length;
    const atual = state.currentExerciseIdx + 1;
    texto('ex-progresso', `${atual} de ${total} exercícios`);
    const barra = document.getElementById('ex-progresso-bar');
    if (barra) barra.style.width = `${(atual / total) * 100}%`;

    document.getElementById('btn-ex-anterior').disabled = state.currentExerciseIdx === 0;

    // O botão precisa dizer o que faz. Antes, no 8º de 8 exercícios ele ainda
    // dizia "Próximo →" e não havia nenhuma forma explícita de finalizar.
    const btnProx = document.getElementById('btn-ex-proximo');
    const ultimo = state.currentExerciseIdx === total - 1;
    btnProx.textContent = ultimo ? 'Finalizar treino ✓' : 'Próximo →';
    btnProx.classList.toggle('btn-finish', ultimo);

    renderSugestao(ex, def);
    renderBotaoAnilhas(def);
  }

  function renderSugestao(ex, def) {
    const el = document.getElementById('ex-sugestao');
    if (!el) return;
    const hist = STORAGE.getExerciseHistory(ex.exerciseId);
    const sug = U.sugerirProgressao(def, hist[0]);
    if (!sug) {
      el.style.display = 'none';
      return;
    }
    const rec = hist.reduce((m, h) => Math.max(m, U.volumeSeries(h.series) ? h.series.reduce(
      (a, s) => Math.max(a, s.aquecimento ? 0 : (parseFloat(s.peso) || 0)), 0) : 0), 0);
    el.innerHTML = `<strong>${U.esc(sug.texto)}</strong>
      <span class="muted"> • recorde ${rec}kg • ${hist.length} sessõe${hist.length === 1 ? '' : 's'}</span>`;
    el.style.display = 'block';
  }

  function svgGenerico(nome) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#1a1f2e"/><circle cx="200" cy="130" r="46" fill="#5dffd1"/><text x="200" y="210" text-anchor="middle" fill="#e6e9ef" font-size="18" font-family="Arial">${U.esc(String(nome).slice(0, 22))}</text></svg>`;
  }

  function renderSeries(ex) {
    const cont = document.getElementById('series-container');
    if (!cont) return;
    const hist = STORAGE.getExerciseHistory(ex.exerciseId);
    const ultima = hist[0];

    cont.innerHTML = '';
    ex.series.forEach((serie, idx) => {
      const ref = ultima && (ultima.series || []).filter(s => !s.aquecimento)[
        ex.series.slice(0, idx).filter(s => !s.aquecimento).length
      ];

      if (!serie.aquecimento && ref && !serie.peso && !serie._preenchida) {
        serie.peso = ref.peso || 0;
        serie.reps = ref.reps || '';
        serie._preenchida = true;
      }

      const dica = ref && (ref.peso || ref.reps)
        ? `<div class="serie-prev-tag">Ant: ${ref.peso || 0}kg × ${U.esc(ref.reps || '—')}</div>` : '';

      const div = document.createElement('div');
      div.className = 'serie-item' + (serie.feito ? ' done' : '') + (serie.aquecimento ? ' aquecimento' : '');
      div.innerHTML = `
        <div class="serie-num">
          <span class="serie-idx-num">${serie.aquecimento ? '🔥' : (ex.series.slice(0, idx).filter(s => !s.aquecimento).length + 1)}</span>
          ${serie.aquecimento ? '<div class="serie-prev-tag">aquec.</div>' : dica}
        </div>
        <div class="serie-fields">
          <label><span>Peso (kg)</span>
            <input type="number" min="0" step="0.5" data-field="peso" data-idx="${idx}"
                   value="${serie.peso || ''}" placeholder="0" inputmode="decimal"></label>
          <label><span>Reps</span>
            <input type="text" data-field="reps" data-idx="${idx}"
                   value="${U.esc(serie.reps || '')}" placeholder="ex: 10" inputmode="numeric"></label>
        </div>
        <button type="button" class="serie-check" data-idx="${idx}"
                aria-label="${serie.feito ? 'Desmarcar' : 'Marcar'} série ${idx + 1}"
                aria-pressed="${serie.feito}">${serie.feito ? '✓' : '○'}</button>`;
      cont.appendChild(div);
    });

    const btnAq = document.getElementById('btn-aquecimento');
    if (btnAq) {
      const temAq = ex.series.some(s => s.aquecimento);
      btnAq.style.display = temAq ? 'none' : '';
    }
  }

  function adicionarSerie() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const ultima = ex.series[ex.series.length - 1];
    ex.series.push({
      idx: ex.series.length,
      peso: ultima ? ultima.peso : 0,
      reps: ultima ? ultima.reps : '',
      feito: false,
      aquecimento: false
    });
    renderSeries(ex);
    persistirSessao();
  }

  function removerSerie() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const efetivas = ex.series.filter(s => !s.aquecimento);
    if (efetivas.length <= 1) return toast('O exercício precisa de pelo menos 1 série.');
    for (let i = ex.series.length - 1; i >= 0; i--) {
      if (!ex.series[i].aquecimento) { ex.series.splice(i, 1); break; }
    }
    renderSeries(ex);
    persistirSessao();
  }

  /** Rampa de aquecimento a partir da carga alvo da primeira série. */
  function adicionarAquecimento() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const alvo = ex.series.find(s => !s.aquecimento && s.peso > 0);
    if (!alvo) return toast('Preencha a carga da primeira série para gerar o aquecimento.');
    const rampa = U.gerarAquecimento(alvo.peso, ex.exerciseObj);
    if (!rampa.length) return toast('Aquecimento não se aplica a este exercício.');
    ex.series = rampa.concat(ex.series);
    renderSeries(ex);
    persistirSessao();
    toast(`${rampa.length} séries de aquecimento adicionadas.`);
  }

  document.addEventListener('input', (e) => {
    if (!state.currentWorkout || !e.target.dataset.field) return;
    if (!e.target.closest('#series-container')) return;
    const idx = parseInt(e.target.dataset.idx, 10);
    const serie = state.currentWorkout.exercises[state.currentExerciseIdx].series[idx];
    if (!serie) return;
    if (e.target.dataset.field === 'peso') serie.peso = parseFloat(e.target.value) || 0;
    else serie.reps = e.target.value;
    persistirSessao();
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.serie-check');
    if (!btn || !state.currentWorkout) return;
    const idx = parseInt(btn.dataset.idx, 10);
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const serie = ex.series[idx];
    if (!serie) return;

    serie.feito = !serie.feito;

    if (serie.feito) {
      if (!serie.aquecimento) verificarRecorde(ex, serie);
      const descanso = serie.aquecimento
        ? Math.round((ex.exerciseObj.descanso || 60) / 2)
        : (ex.exerciseObj.descanso || 60);
      iniciarDescanso(descanso);
    }
    renderSeries(ex);
    persistirSessao();
  });

  /**
   * Recorde por carga OU por repetições.
   * Antes exigia `maxAnterior > 0`, então a primeira vez nunca contava — e
   * exercícios de peso corporal jamais batiam recorde nenhum.
   */
  function verificarRecorde(ex, serie) {
    const peso = parseFloat(serie.peso) || 0;
    const reps = parseInt(serie.reps, 10) || 0;
    if (!reps) return;

    const hist = STORAGE.getExerciseHistory(ex.exerciseId);
    let maxPeso = 0, maxReps = 0;
    hist.forEach(h => (h.series || []).forEach(s => {
      if (s.aquecimento) return;
      maxPeso = Math.max(maxPeso, parseFloat(s.peso) || 0);
      if ((parseFloat(s.peso) || 0) >= peso) maxReps = Math.max(maxReps, parseInt(s.reps, 10) || 0);
    }));

    const nome = ex.exerciseObj.nome;
    if (peso > 0 && peso > maxPeso) {
      somRecorde(); vibrar([80, 60, 80, 60, 200]);
      toast(hist.length === 0
        ? `🏆 Primeiro registro: ${peso}kg no ${nome}!`
        : `🏆 NOVO RECORDE: ${peso}kg no ${nome}!`);
      marcarRecorde(ex, serie, 'peso');
    } else if (peso > 0 && peso >= maxPeso && reps > maxReps && maxReps > 0) {
      somRecorde(); vibrar([80, 60, 150]);
      toast(`🏆 RECORDE DE REPS: ${reps} com ${peso}kg no ${nome}!`);
      marcarRecorde(ex, serie, 'reps');
    } else if (peso === 0 && reps > maxReps) {
      somRecorde(); vibrar([80, 60, 150]);
      toast(hist.length === 0
        ? `🏆 Primeiro registro: ${reps} reps no ${nome}!`
        : `🏆 NOVO RECORDE: ${reps} repetições no ${nome}!`);
      marcarRecorde(ex, serie, 'reps');
    }
  }

  function marcarRecorde(ex, serie, tipo) {
    serie.recorde = tipo;
    if (!state.currentWorkout._recordes) state.currentWorkout._recordes = [];
    state.currentWorkout._recordes.push({ nome: ex.exerciseObj.nome, tipo, peso: serie.peso, reps: serie.reps });
  }

  // =============== NAVEGAÇÃO ENTRE EXERCÍCIOS ===============
  function proximoExercicio() {
    if (!state.currentWorkout) return;
    const total = state.currentWorkout.exercises.length;
    if (state.currentExerciseIdx >= total - 1) return finalizarTreinoConfirm();
    state.currentExerciseIdx++;
    persistirSessao();
    renderExercicioAtual();
    window.scrollTo(0, 0);
  }

  function exercicioAnterior() {
    if (state.currentExerciseIdx > 0) {
      state.currentExerciseIdx--;
      persistirSessao();
      renderExercicioAtual();
      window.scrollTo(0, 0);
    }
  }

  function irParaExercicio(idx) {
    if (!state.currentWorkout) return;
    if (idx < 0 || idx >= state.currentWorkout.exercises.length) return;
    state.currentExerciseIdx = idx;
    fecharModal('modal-lista');
    persistirSessao();
    renderExercicioAtual();
    window.scrollTo(0, 0);
  }

  /** Aparelho ocupado é regra, não exceção: a lista deixa pular e voltar. */
  function abrirListaExercicios() {
    if (!state.currentWorkout) return;
    const lista = document.getElementById('lista-exercicios');
    lista.innerHTML = state.currentWorkout.exercises.map((ex, i) => {
      const feitas = ex.series.filter(s => s.feito && !s.aquecimento).length;
      const totais = ex.series.filter(s => !s.aquecimento).length;
      const completo = feitas === totais && totais > 0;
      return `
        <button class="lista-ex-item ${i === state.currentExerciseIdx ? 'atual' : ''} ${completo ? 'completo' : ''} ${ex.pulado ? 'pulado' : ''}"
                onclick="window.GymApp.irParaExercicio(${i})">
          <span class="lista-ex-num">${completo ? '✓' : (ex.pulado ? '↷' : i + 1)}</span>
          <span class="lista-ex-info">
            <strong>${U.esc(ex.exerciseObj.nome)}</strong>
            <span class="muted">${U.esc(ex.exerciseObj.grupo)} • ${feitas}/${totais} séries</span>
          </span>
        </button>`;
    }).join('');
    abrirModal('modal-lista');
  }

  function pularExercicio() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    ex.pulado = true;
    toast(`"${ex.exerciseObj.nome}" pulado.`);
    persistirSessao();
    proximoExercicio();
  }

  // =============== TIMER DE DESCANSO ===============
  function iniciarDescanso(segundos) {
    pararDescanso();
    state.restTotal = segundos;
    state.restEndsAt = Date.now() + segundos * 1000;
    const painel = document.getElementById('rest-timer');
    if (painel) painel.style.display = 'flex';
    atualizarDescanso();
    state.restInterval = setInterval(atualizarDescanso, 250);
  }

  /** Calcula pelo instante-alvo: sobrevive a aba oculta e tela apagada. */
  function atualizarDescanso() {
    if (!state.restEndsAt) return;
    const restante = (state.restEndsAt - Date.now()) / 1000;

    const txt = document.getElementById('rest-timer-text');
    if (txt) txt.textContent = U.formatarRelogio(Math.max(0, restante));

    const anel = document.getElementById('rest-ring');
    if (anel && state.restTotal > 0) {
      const pct = Math.max(0, Math.min(1, restante / state.restTotal));
      anel.style.setProperty('--pct', String(pct));
    }

    if (restante <= 0) {
      pararDescanso();
      vibrar([200, 100, 200]);
      somFimDescanso();
      notificar('Descanso acabou', 'Hora da próxima série 💪');
      toast('⏰ Descanso finalizado! Próxima série 💪');
    }
  }

  function ajustarDescanso(delta) {
    if (!state.restEndsAt) return iniciarDescanso(Math.max(15, delta > 0 ? delta : 30));
    state.restEndsAt += delta * 1000;
    state.restTotal = Math.max(state.restTotal + delta, 1);
    if (state.restEndsAt <= Date.now()) pularDescanso();
    else atualizarDescanso();
  }

  function pararDescanso() {
    if (state.restInterval) clearInterval(state.restInterval);
    state.restInterval = null;
    state.restEndsAt = null;
    const painel = document.getElementById('rest-timer');
    if (painel) painel.style.display = 'none';
  }

  function pularDescanso() { pararDescanso(); }

  /** Aviso com a tela apagada — o beep sozinho não resolve no bolso. */
  function notificar(titulo, corpo) {
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      new Notification(titulo, { body: corpo, icon: 'assets/icons/icon-192.png', tag: 'gym-rest' });
    } catch (e) {}
  }

  function pedirPermissaoNotificacao() {
    if (!('Notification' in window) || Notification.permission !== 'default') return;
    Notification.requestPermission().catch(() => {});
  }

  // =============== FINALIZAR TREINO ===============
  function finalizarTreinoConfirm() {
    if (!state.currentWorkout) return;
    const feitas = contarSeriesFeitas();
    if (feitas === 0) {
      if (!confirm('Nenhuma série foi marcada. Finalizar assim mesmo? O treino não será salvo.')) return;
      pararDescanso(); pararCronometro(); liberarTela();
      STORAGE.limparSessao();
      state.currentWorkout = null;
      navegar('hoje');
      return toast('Treino encerrado sem registros.');
    }
    finalizarTreino();
  }

  /** Encerrar no meio salva o que foi feito — treino parcial é dado válido. */
  function encerrarAqui() {
    if (!state.currentWorkout) return;
    const feitas = contarSeriesFeitas();
    if (feitas === 0) return toast('Marque pelo menos uma série antes de encerrar.');
    if (!confirm(`Encerrar o treino agora? ${feitas} séries serão salvas.`)) return;
    finalizarTreino();
  }

  function contarSeriesFeitas() {
    if (!state.currentWorkout) return 0;
    return state.currentWorkout.exercises.reduce(
      (acc, ex) => acc + ex.series.filter(s => s.feito && !s.aquecimento).length, 0);
  }

  function finalizarTreino() {
    if (!state.currentWorkout) return;
    pararDescanso();
    pararCronometro();
    liberarTela();

    const w = state.currentWorkout;
    const finalizado = {
      id: w.id,
      date: w.date,
      startedAt: w.startedAt,
      finishedAt: new Date().toISOString(),
      divisionIndex: w.divisionIndex,
      divisionName: w.divisionName,
      exercises: w.exercises
        .filter(e => e.series.some(s => s.feito))
        .map(e => ({
          exerciseId: e.exerciseId,
          exerciseIdPlanejado: e.exerciseIdPlanejado,
          series: e.series.map(({ idx, peso, reps, feito, aquecimento, recorde }) =>
            ({ idx, peso, reps, feito, aquecimento: !!aquecimento, ...(recorde ? { recorde } : {}) })),
          notes: e.notes || ''
        }))
    };

    STORAGE.addWorkout(finalizado);
    STORAGE.limparSessao();

    // Contador de sessões por dia da divisão: é ele que gira os acessórios.
    if (state.division && state.division.dias[w.divisionIndex]) {
      state.division.dias[w.divisionIndex].sessoes =
        (state.division.dias[w.divisionIndex].sessoes || 0) + 1;
      state.division.workoutsCompleted = (state.division.workoutsCompleted || 0) + 1;
      STORAGE.setDivision(state.division);
    }

    somFimTreino();
    vibrar([100, 50, 100, 50, 300]);
    mostrarResumo(finalizado, w._recordes || []);

    state.currentWorkout = null;
    state.currentExerciseIdx = 0;
  }

  // =============== RESUMO / COMPARTILHAR ===============
  function mostrarResumo(w, recordes) {
    const dur = new Date(w.finishedAt) - new Date(w.startedAt);
    const volume = w.exercises.reduce((a, e) => a + U.volumeSeries(e.series), 0);
    const series = w.exercises.reduce((a, e) => a + e.series.filter(s => s.feito && !s.aquecimento).length, 0);

    const corpo = document.getElementById('resumo-corpo');
    corpo.innerHTML = `
      <div class="resumo-titulo">
        <span class="eyebrow">Treino concluído</span>
        <h2>${U.esc(w.divisionName)}</h2>
        <p class="muted">${U.esc(U.formatarLongo(w.date))}</p>
      </div>
      <div class="resumo-stats">
        <div><strong>${U.formatarDuracao(dur)}</strong><span>duração</span></div>
        <div><strong>${w.exercises.length}</strong><span>exercícios</span></div>
        <div><strong>${series}</strong><span>séries</span></div>
        <div><strong>${Math.round(volume).toLocaleString('pt-BR')}<small>kg</small></strong><span>volume</span></div>
      </div>
      ${recordes.length ? `
        <div class="resumo-recordes">
          <h4>🏆 ${recordes.length} recorde${recordes.length > 1 ? 's' : ''}</h4>
          ${recordes.map(r => `<p>${U.esc(r.nome)} — ${r.peso}kg × ${U.esc(r.reps)}</p>`).join('')}
        </div>` : ''}`;

    state._ultimoResumo = { w, volume, series, dur, recordes };
    abrirModal('modal-resumo');
  }

  function fecharResumo() {
    fecharModal('modal-resumo');
    navegar('hoje');
  }

  /** Card em canvas + Web Share. É a única alça orgânica de um app assim. */
  async function compartilharResumo() {
    const r = state._ultimoResumo;
    if (!r) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1080;
    const c = canvas.getContext('2d');

    const grad = c.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#0f1419'); grad.addColorStop(1, '#1a2332');
    c.fillStyle = grad; c.fillRect(0, 0, 1080, 1080);

    c.fillStyle = '#5dffd1';
    c.font = 'bold 34px system-ui, sans-serif';
    c.fillText('GYMTRACKER', 80, 130);

    c.fillStyle = '#e6e9ef';
    c.font = 'bold 78px system-ui, sans-serif';
    quebrarTexto(c, r.w.divisionName, 80, 260, 920, 88);

    c.fillStyle = '#8a92a6';
    c.font = '34px system-ui, sans-serif';
    c.fillText(U.formatarLongo(r.w.date), 80, 350);

    const cards = [
      [U.formatarDuracao(r.dur), 'duração'],
      [String(r.w.exercises.length), 'exercícios'],
      [String(r.series), 'séries'],
      [Math.round(r.volume).toLocaleString('pt-BR') + ' kg', 'volume']
    ];
    cards.forEach(([valor, rotulo], i) => {
      const x = 80 + (i % 2) * 470;
      const y = 450 + Math.floor(i / 2) * 220;
      c.fillStyle = 'rgba(255,255,255,0.05)';
      c.fillRect(x, y, 430, 180);
      c.fillStyle = '#5dffd1';
      c.font = 'bold 56px system-ui, sans-serif';
      c.fillText(valor, x + 30, y + 90);
      c.fillStyle = '#8a92a6';
      c.font = '30px system-ui, sans-serif';
      c.fillText(rotulo, x + 30, y + 140);
    });

    if (r.recordes.length) {
      c.fillStyle = '#ffb547';
      c.font = 'bold 42px system-ui, sans-serif';
      c.fillText(`🏆 ${r.recordes.length} recorde${r.recordes.length > 1 ? 's' : ''} pessoal${r.recordes.length > 1 ? 'is' : ''}`, 80, 960);
    }

    canvas.toBlob(async (blob) => {
      if (!blob) return toast('Não foi possível gerar a imagem.');
      const arquivo = new File([blob], 'treino.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo], title: 'Meu treino', text: `${r.w.divisionName} — ${Math.round(r.volume)}kg de volume 💪` });
          return;
        } catch (e) { if (e.name === 'AbortError') return; }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `treino-${r.w.date}.png`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast('Imagem salva!');
    }, 'image/png');
  }

  function quebrarTexto(ctx, texto, x, y, largura, alturaLinha) {
    const palavras = String(texto).split(' ');
    let linha = '';
    for (const p of palavras) {
      const teste = linha + p + ' ';
      if (ctx.measureText(teste).width > largura && linha) {
        ctx.fillText(linha.trim(), x, y);
        linha = p + ' '; y += alturaLinha;
      } else linha = teste;
    }
    ctx.fillText(linha.trim(), x, y);
  }

  // =============== CALCULADORA DE ANILHAS ===============
  function renderBotaoAnilhas(def) {
    const btn = document.getElementById('btn-anilhas');
    if (!btn) return;
    const usaAnilhas = ['Barra', 'Smith', 'Leg Press', 'Hack'].includes(def.equipamento);
    btn.style.display = usaAnilhas ? '' : 'none';
  }

  function abrirAnilhas() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const alvo = ex.series.find(s => !s.aquecimento && s.peso > 0);
    const peso = alvo ? alvo.peso : 0;
    const input = document.getElementById('anilhas-peso');
    input.value = peso || '';
    calcularAnilhasUI();
    abrirModal('modal-anilhas');
  }

  function calcularAnilhasUI() {
    const peso = parseFloat(document.getElementById('anilhas-peso').value) || 0;
    const barra = parseFloat(document.getElementById('anilhas-barra').value) || 20;
    const saida = document.getElementById('anilhas-resultado');
    if (!peso) { saida.innerHTML = '<p class="muted">Digite o peso total.</p>'; return; }

    const r = U.calcularAnilhas(peso, barra, state.prefs.anilhas || U.ANILHAS_PADRAO);
    if (r.porLado.length === 0 && peso <= barra) {
      saida.innerHTML = `<p class="muted">Só a barra (${barra}kg), sem anilhas.</p>`;
      return;
    }

    const cores = { 20: '#c0392b', 15: '#2980b9', 10: '#27ae60', 5: '#f1c40f', 2.5: '#95a5a6', 2: '#7f8c8d', 1.5: '#7f8c8d', 1: '#7f8c8d' };
    saida.innerHTML = `
      <div class="anilhas-barra-visual">
        <div class="anilhas-lado">
          ${r.porLado.map(a => `<span class="anilha" style="background:${cores[a] || '#7f8c8d'};height:${Math.min(100, 34 + a * 3)}%">${a}</span>`).join('')}
        </div>
        <div class="anilhas-haste"><span>${barra}kg</span></div>
        <div class="anilhas-lado espelho">
          ${r.porLado.slice().reverse().map(a => `<span class="anilha" style="background:${cores[a] || '#7f8c8d'};height:${Math.min(100, 34 + a * 3)}%">${a}</span>`).join('')}
        </div>
      </div>
      <p class="anilhas-texto">
        <strong>Cada lado:</strong> ${r.porLado.length ? r.porLado.join(' + ') + ' kg' : 'nenhuma anilha'}
      </p>
      ${!r.possivel ? `<p class="anilhas-aviso">⚠️ Faltam ${r.sobra}kg — não dá para montar exatamente ${peso}kg com as anilhas disponíveis.</p>` : ''}`;
  }

  // =============== TROCAR EXERCÍCIO ===============
  function trocarExercicio() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const def = ex.exerciseObj;
    const alternativas = alternativasPara(def, null);
    if (!alternativas.length) return toast('Nenhuma alternativa encontrada.');

    texto('swap-grupo', `${def.grupo} • ${def.equipamento}`);
    renderListaAlternativas('swap-list', alternativas, (alt) => confirmarTroca(alt));
    abrirModal('modal-swap');
  }

  function alternativasPara(def, excluirEquipamento) {
    const idBase = def._originalId || def.id;
    let alts = (window.SIMILAR_EXERCISES[idBase] || [])
      .map(id => window.EXERCISES.find(e => e.id === id))
      .filter(e => e && e.id !== def.id);

    if (excluirEquipamento) alts = alts.filter(e => e.equipamento !== excluirEquipamento);

    if (alts.length < 3) {
      const extras = window.EXERCISES.filter(e =>
        e.grupo === def.grupo && e.id !== def.id &&
        !alts.some(a => a.id === e.id) &&
        (!excluirEquipamento || e.equipamento !== excluirEquipamento)
      );
      alts = alts.concat(extras).slice(0, 8);
    }
    // Quem tem o aparelho aparece primeiro.
    return alts.sort((a, b) =>
      (state.equipment[b.equipamento] !== false ? 1 : 0) - (state.equipment[a.equipamento] !== false ? 1 : 0));
  }

  function renderListaAlternativas(containerId, alternativas, aoClicar) {
    const lista = document.getElementById(containerId);
    lista.innerHTML = '';
    alternativas.forEach(alt => {
      const tem = state.equipment[alt.equipamento] !== false;
      const div = document.createElement('button');
      div.type = 'button';
      div.className = 'swap-item';
      div.innerHTML = `
        <span class="swap-item-img"><img src="${U.esc(alt.imagem)}" alt="" loading="lazy"></span>
        <span class="swap-item-info">
          <strong>${U.esc(alt.nome)}</strong>
          <span class="muted">${U.esc(alt.equipamento)} • ${alt.series}×${U.esc(alt.reps)}</span>
        </span>
        <span class="swap-item-eq ${tem ? 'tem' : 'nao-tem'}">${tem ? '✓' : '✗'}</span>`;
      div.onclick = () => aoClicar(alt);
      lista.appendChild(div);
    });
  }

  function confirmarTroca(novo) {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const anterior = ex.exerciseObj.nome;
    ex.exerciseObj = { ...novo };
    ex.exerciseId = novo.id;
    ex.series = criarSeriesVazias(novo.series || 3);
    fecharModal('modal-swap');
    persistirSessao();
    renderExercicioAtual();
    toast(`${anterior} → ${novo.nome}`);
  }

  // =============== EQUIPAMENTO INDISPONÍVEL ===============
  /**
   * As alternativas listadas aqui não tinham onclick nenhum: o usuário via uma
   * lista bonita e não conseguia escolher nada. "Confirmar" só marcava o
   * equipamento e fechava, deixando a pessoa parada no mesmo exercício.
   */
  function marcarEquipamentoIndisponivel() {
    if (!state.currentWorkout) return;
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const def = ex.exerciseObj;
    const eq = def.equipamento;

    if (eq === 'Peso corporal') return toast('Este exercício não usa equipamento.');

    texto('equip-nome', eq);
    const alternativas = alternativasPara(def, eq);
    const cont = document.getElementById('equip-alternatives');

    if (alternativas.length) {
      cont.innerHTML = '<p class="muted">Escolha o que fazer no lugar:</p><div id="equip-list"></div>';
      renderListaAlternativas('equip-list', alternativas, (alt) => {
        STORAGE.setEquipmentItem(eq, false);
        state.equipment[eq] = false;
        fecharModal('modal-equip');
        confirmarTrocaPorIndisponivel(alt, eq);
      });
    } else {
      cont.innerHTML = '<p class="muted">Nenhuma alternativa encontrada para este grupo.</p>';
    }
    abrirModal('modal-equip');
  }

  function confirmarTrocaPorIndisponivel(alt, eq) {
    const ex = state.currentWorkout.exercises[state.currentExerciseIdx];
    const anterior = ex.exerciseObj.nome;
    ex.exerciseObj = { ...alt, _substituiu: anterior };
    ex.exerciseId = alt.id;
    ex.series = criarSeriesVazias(alt.series || 3);
    persistirSessao();
    renderExercicioAtual();
    toast(`"${eq}" marcado como indisponível. Agora: ${alt.nome}`);
  }

  /** Marca o aparelho como indisponível sem trocar nada agora. */
  function apenasMarcarIndisponivel() {
    if (!state.currentWorkout) return;
    const eq = state.currentWorkout.exercises[state.currentExerciseIdx].exerciseObj.equipamento;
    STORAGE.setEquipmentItem(eq, false);
    state.equipment[eq] = false;
    fecharModal('modal-equip');
    toast(`"${eq}" marcado como indisponível nos próximos treinos.`);
  }

  // =============== TELA TREINOS ===============
  function renderTreinos() {
    const cont = document.getElementById('treinos-list');
    if (!cont) return;

    if (!state.division || !state.division.dias.length) {
      cont.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🗓️</div>
          <h3>Você ainda não tem um plano</h3>
          <p class="muted">Monte sua divisão em menos de um minuto.</p>
          <button class="btn btn-primary" onclick="window.GymApp.refazerPlano()">Criar meu plano</button>
        </div>`;
      return;
    }

    const treinoHoje = getTreinoDoDia();
    cont.innerHTML = state.division.dias.map((dia, idx) => {
      const eHoje = treinoHoje && treinoHoje.divisionIndex === idx;
      return `
        <div class="treino-card ${eHoje ? 'destaque' : ''}">
          <div class="treino-info">
            <h3>${U.esc(dia.nome)} ${eHoje ? '<span class="tag-hoje">hoje</span>' : ''}</h3>
            <p class="muted">${dia.grupos.map(U.esc).join(' • ')}</p>
            <p class="muted small">${dia.sessoes || 0} sessõe${(dia.sessoes || 0) === 1 ? '' : 's'} feitas</p>
          </div>
          <button class="btn btn-primary btn-sm" onclick="window.GymApp.iniciarTreinoPorIndice(${idx})">Iniciar</button>
        </div>`;
    }).join('') + `
      <button class="btn btn-ghost btn-block mt-2" onclick="window.GymApp.refazerPlano()">
        🔄 Refazer meu plano de treino
      </button>`;
  }

  function iniciarTreinoPorIndice(idx) {
    const dia = { ...state.division.dias[idx], divisionIndex: idx };
    iniciarTreino(dia);
  }

  /** Antes não existia nenhuma forma de trocar de divisão depois do onboarding. */
  function refazerPlano() {
    if (state.division && !confirm('Refazer o plano? Seu histórico de treinos é mantido.')) return;
    onboardingData = { ...(state.profile || {}) };
    navegar('onboarding');
    mostrarPassoOnboarding(3);
    preencherOnboarding();
  }

  // =============== BUSCA DE EXERCÍCIOS ===============
  // O banco de 133 exercícios era invisível: só aparecia no modal de troca ou
  // depois que a pessoa já tinha treinado aquele exercício.
  let filtroBusca = { texto: '', grupo: '', equipamento: '' };

  function renderBuscaExercicios() {
    const selGrupo = document.getElementById('busca-grupo');
    if (selGrupo && !selGrupo.dataset.pronto) {
      const grupos = [...new Set(window.EXERCISES.map(e => e.grupo))].sort();
      selGrupo.innerHTML = '<option value="">Todos os grupos</option>' +
        grupos.map(g => `<option value="${U.esc(g)}">${U.esc(g)}</option>`).join('');
      selGrupo.dataset.pronto = '1';
    }
    const selEq = document.getElementById('busca-equipamento');
    if (selEq && !selEq.dataset.pronto) {
      const eqs = [...new Set(window.EXERCISES.map(e => e.equipamento))].sort();
      selEq.innerHTML = '<option value="">Todos os equipamentos</option>' +
        eqs.map(g => `<option value="${U.esc(g)}">${U.esc(g)}</option>`).join('');
      selEq.dataset.pronto = '1';
    }
    aplicarFiltroBusca();
  }

  function aplicarFiltroBusca() {
    const termo = U.normalizar(filtroBusca.texto);
    const lista = window.EXERCISES.filter(e => {
      if (filtroBusca.grupo && e.grupo !== filtroBusca.grupo) return false;
      if (filtroBusca.equipamento && e.equipamento !== filtroBusca.equipamento) return false;
      if (!termo) return true;
      return U.normalizar(e.nome).includes(termo) ||
             U.normalizar(e.grupo).includes(termo) ||
             U.normalizar(e.equipamento).includes(termo);
    });

    texto('busca-contagem', `${lista.length} de ${window.EXERCISES.length} exercícios`);
    const cont = document.getElementById('busca-resultados');
    if (!lista.length) {
      cont.innerHTML = '<p class="muted center mt-2">Nenhum exercício encontrado.</p>';
      return;
    }
    cont.innerHTML = lista.map(e => {
      const tem = state.equipment[e.equipamento] !== false;
      const hist = STORAGE.getExerciseHistory(e.id);
      const rec = hist.reduce((m, h) => Math.max(m, (h.series || []).reduce(
        (a, s) => Math.max(a, s.aquecimento ? 0 : (parseFloat(s.peso) || 0)), 0)), 0);
      return `
        <button type="button" class="ex-card" onclick="window.GymApp.verExercicio('${U.esc(e.id)}')">
          <span class="ex-card-img"><img src="${U.esc(e.imagem)}" alt="" loading="lazy"></span>
          <span class="ex-card-info">
            <strong>${U.esc(e.nome)}</strong>
            <span class="muted">${U.esc(e.grupo)} • ${U.esc(e.equipamento)}</span>
            ${rec > 0 ? `<span class="ex-card-pr">Seu recorde: ${rec}kg</span>` : ''}
          </span>
          ${!tem ? '<span class="swap-item-eq nao-tem" title="Você não tem este aparelho">✗</span>' : ''}
        </button>`;
    }).join('');
  }

  function verExercicio(id) {
    const e = window.EXERCISES.find(x => x.id === id);
    if (!e) return;
    const hist = STORAGE.getExerciseHistory(id);
    const corpo = document.getElementById('detalhe-corpo');
    corpo.innerHTML = `
      <div class="detalhe-img"><img src="${U.esc(e.imagem)}" alt="${U.esc(e.nome)}"></div>
      <span class="group-tag">${U.esc(e.grupo)}</span>
      <h2>${U.esc(e.nome)}</h2>
      <p class="muted">${U.esc(e.equipamento)} • ${e.series}×${U.esc(e.reps)} • ${e.descanso}s de descanso • ${U.esc(e.nivel)}</p>
      <h3>📋 Como executar</h3><p>${U.esc(e.descricao)}</p>
      <h3 style="color:var(--danger)">⚠️ Erros comuns</h3><p>${U.esc(e.erros)}</p>
      <h3 style="color:var(--success)">💡 Dicas</h3><p>${U.esc(e.dicas)}</p>
      ${hist.length ? `
        <h3>📈 Seu histórico</h3>
        <p class="muted">${hist.length} sessõe${hist.length === 1 ? '' : 's'} registradas</p>
        <div class="chart-wrapper"><canvas id="chart-detalhe" height="180"></canvas></div>` : ''}
      <details class="exercise-info mt-2">
        <summary>🎥 Vídeo demonstrativo</summary>
        <div class="exercise-video" style="margin-top:12px">
          <iframe id="detalhe-video" src="" allowfullscreen loading="lazy" title="Vídeo de ${U.esc(e.nome)}"></iframe>
        </div>
      </details>`;

    const det = corpo.querySelector('details');
    const ifr = corpo.querySelector('#detalhe-video');
    if (det && ifr) det.ontoggle = () => { ifr.src = det.open ? e.video : ''; };

    abrirModal('modal-detalhe');
    if (hist.length) {
      aposLayout(() => CHARTS.renderWeightEvolution('chart-detalhe', hist));
    }
  }

  document.addEventListener('input', (e) => {
    if (e.target.id === 'busca-texto') { filtroBusca.texto = e.target.value; aplicarFiltroBusca(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'busca-grupo') { filtroBusca.grupo = e.target.value; aplicarFiltroBusca(); }
    if (e.target.id === 'busca-equipamento') { filtroBusca.equipamento = e.target.value; aplicarFiltroBusca(); }
    if (e.target.id === 'anilhas-barra') calcularAnilhasUI();
  });

  // =============== HISTÓRICO ===============
  function renderHistorico() {
    const treinos = STORAGE.getWorkouts();
    const cont = document.getElementById('historico-list');
    if (!cont) return;

    if (!treinos.length) {
      cont.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📊</div>
          <h3>Nenhum treino ainda</h3>
          <p class="muted">Seu primeiro treino aparece aqui.</p>
        </div>`;
      const el = document.getElementById('exercise-history-list');
      if (el) el.innerHTML = '';
      return;
    }

    cont.innerHTML = treinos.map(w => {
      const volume = (w.exercises || []).reduce((a, ex) => a + U.volumeSeries(ex.series), 0);
      const dur = w.startedAt && w.finishedAt ? new Date(w.finishedAt) - new Date(w.startedAt) : 0;
      const recordes = (w.exercises || []).reduce(
        (a, ex) => a + (ex.series || []).filter(s => s.recorde).length, 0);
      return `
        <div class="historico-card">
          <div class="historico-header">
            <h3>${U.esc(w.divisionName)} ${recordes ? `<span class="tag-pr">🏆 ${recordes}</span>` : ''}</h3>
            <span class="muted">${U.esc(U.formatarLongo(w.date))}</span>
          </div>
          <div class="historico-stats">
            <div><strong>${(w.exercises || []).length}</strong> exercícios</div>
            <div><strong>${Math.round(volume).toLocaleString('pt-BR')}</strong> kg</div>
            ${dur ? `<div><strong>${U.formatarDuracao(dur)}</strong></div>` : ''}
          </div>
          <details>
            <summary>Ver detalhes</summary>
            <ul class="historico-exercicios">
              ${(w.exercises || []).map(ex => {
                const def = window.EXERCISES.find(e => e.id === ex.exerciseId);
                const series = (ex.series || []).filter(s => !s.aquecimento)
                  .map(s => `${s.peso || 0}kg × ${U.esc(s.reps || '—')}${s.recorde ? ' 🏆' : ''}`).join(' | ');
                return `<li><strong>${U.esc(def ? def.nome : ex.exerciseId)}</strong>: ${series}</li>`;
              }).join('')}
            </ul>
          </details>
          <button class="btn btn-ghost btn-sm" onclick="window.GymApp.excluirTreinoConfirm('${U.esc(w.id)}')">Excluir</button>
        </div>`;
    }).join('');

    renderListaEvolucao();
  }

  function excluirTreinoConfirm(id) {
    if (!confirm('Excluir este treino do histórico?')) return;
    STORAGE.deleteWorkout(id);
    renderHistorico();
    toast('Treino excluído.');
  }

  /**
   * Antes isto criava uma instância de Chart.js por exercício com histórico —
   * inclusive nos acordeões fechados — e nunca destruía nenhuma.
   * Agora o gráfico só nasce quando a pessoa abre o item.
   */
  function renderListaEvolucao() {
    const cont = document.getElementById('exercise-history-list');
    if (!cont) return;

    const comHistorico = window.EXERCISES
      .map(ex => ({ ex, hist: STORAGE.getExerciseHistory(ex.id) }))
      .filter(x => x.hist.length > 0)
      .sort((a, b) => b.hist.length - a.hist.length);

    if (!comHistorico.length) { cont.innerHTML = ''; return; }

    cont.innerHTML = comHistorico.map(({ ex, hist }) => {
      const max = hist.reduce((acc, h) => Math.max(acc, (h.series || []).reduce(
        (a, s) => Math.max(a, s.aquecimento ? 0 : (parseFloat(s.peso) || 0)), 0)), 0);
      return `
        <div class="exercise-history-card" data-ex="${U.esc(ex.id)}">
          <button type="button" class="eh-header" onclick="window.GymApp.alternarEvolucao(this)">
            <span>
              <strong>${U.esc(ex.nome)}</strong>
              <span class="muted">${hist.length} sessõe${hist.length === 1 ? '' : 's'} • melhor ${max}kg</span>
            </span>
            <span class="arrow">▾</span>
          </button>
          <div class="eh-content">
            <div class="chart-wrapper"><canvas id="chart-${U.esc(ex.id)}" height="180"></canvas></div>
            <div class="table-wrap">
              <table class="eh-table">
                <thead><tr><th>Data</th><th>Séries</th></tr></thead>
                <tbody>${hist.map(h => `<tr>
                  <td>${U.esc(U.formatarLongo(h.date))}</td>
                  <td>${(h.series || []).filter(s => !s.aquecimento).map(s => `${s.peso || 0}kg × ${U.esc(s.reps || '—')}`).join('<br>')}</td>
                </tr>`).join('')}</tbody>
              </table>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  function alternarEvolucao(botao) {
    const card = botao.parentElement;
    const abrindo = !card.classList.contains('open');
    card.classList.toggle('open', abrindo);
    if (!abrindo) return;
    const id = card.dataset.ex;
    if (card.dataset.desenhado) return;
    card.dataset.desenhado = '1';
    aposLayout(() => CHARTS.renderWeightEvolution(`chart-${id}`, STORAGE.getExerciseHistory(id)));
  }

  // =============== ESTATÍSTICAS ===============
  function renderEstatisticas() {
    const treinos = STORAGE.getWorkouts();
    texto('stat-treinos', treinos.length);

    const volume = treinos.reduce((a, w) =>
      a + (w.exercises || []).reduce((s, ex) => s + U.volumeSeries(ex.series), 0), 0);
    texto('stat-volume', Math.round(volume).toLocaleString('pt-BR') + ' kg');

    const grupoCount = {}, exCount = {};
    let cargaMax = 0, exCargaMax = '';
    treinos.forEach(w => (w.exercises || []).forEach(ex => {
      const def = window.EXERCISES.find(e => e.id === ex.exerciseId);
      const series = (ex.series || []).filter(s => !s.aquecimento && s.feito).length;
      if (def) {
        grupoCount[def.grupo] = (grupoCount[def.grupo] || 0) + series;
        exCount[def.nome] = (exCount[def.nome] || 0) + 1;
      }
      (ex.series || []).forEach(s => {
        const p = parseFloat(s.peso) || 0;
        if (!s.aquecimento && p > cargaMax) { cargaMax = p; exCargaMax = def ? def.nome : ''; }
      });
    }));

    const topGrupo = Object.entries(grupoCount).sort((a, b) => b[1] - a[1])[0];
    const topEx = Object.entries(exCount).sort((a, b) => b[1] - a[1])[0];
    texto('stat-grupo-top', topGrupo ? topGrupo[0] : '—');
    texto('stat-ex-top', topEx ? topEx[0] : '—');
    texto('stat-carga-max', cargaMax ? `${cargaMax} kg` : '—');
    const legenda = document.getElementById('stat-carga-max-ex');
    if (legenda) legenda.textContent = exCargaMax ? `em ${exCargaMax}` : '';

    const tempo = treinos.reduce((a, w) =>
      (w.startedAt && w.finishedAt) ? a + (new Date(w.finishedAt) - new Date(w.startedAt)) : a, 0);
    texto('stat-tempo', U.formatarDuracao(tempo));

    aposLayout(() => {
      CHARTS.renderMonthlyWorkouts('chart-mensal', treinos);
      CHARTS.renderMuscleDistribution('chart-grupos', treinos);
      CHARTS.renderVolumeSemanal('chart-volume-semanal', treinos, window.EXERCISES);
    });
  }

  // =============== CALENDÁRIO ===============
  function renderCalendario() {
    const treinos = STORAGE.getWorkouts();
    const datas = new Map();
    treinos.forEach(w => datas.set(w.date, w));

    if (state.calAno === null) {
      const agora = new Date();
      state.calAno = agora.getFullYear();
      state.calMes = agora.getMonth();
    }

    texto('cal-mes-titulo', U.formatarMesAno(state.calAno, state.calMes));

    const prefixo = `${state.calAno}-${String(state.calMes + 1).padStart(2, '0')}`;
    texto('cal-treinos-mes', treinos.filter(w => (w.date || '').startsWith(prefixo)).length);

    // Sequência semanal, mesma métrica da tela Hoje.
    const meta = (state.division && state.division.daysPerWeek) || 3;
    const porSemana = {};
    treinos.forEach(w => {
      const k = U.chaveSemana(w.date);
      porSemana[k] = (porSemana[k] || 0) + 1;
    });
    let seq = 0;
    const cur = new Date();
    const atual = U.chaveSemana(U.hoje());
    for (let i = 0; i < 260; i++) {
      const k = U.chaveSemana(U.chaveData(cur));
      if ((porSemana[k] || 0) >= meta) seq++;
      else if (k !== atual) break;
      cur.setDate(cur.getDate() - 7);
    }
    texto('cal-streak', seq);

    const chaves = Object.keys(porSemana).sort();
    let melhor = 0, corrida = 0, anterior = null;
    chaves.forEach(k => {
      if ((porSemana[k] || 0) < meta) { corrida = 0; anterior = k; return; }
      corrida = (anterior && semanasConsecutivas(anterior, k)) ? corrida + 1 : 1;
      melhor = Math.max(melhor, corrida);
      anterior = k;
    });
    texto('cal-best', melhor);

    const grid = document.getElementById('cal-grid');
    grid.innerHTML = '';
    const primeiroDia = new Date(state.calAno, state.calMes, 1).getDay();
    const diasNoMes = new Date(state.calAno, state.calMes + 1, 0).getDate();
    const hojeStr = U.hoje();

    for (let i = 0; i < primeiroDia; i++) {
      const v = document.createElement('div');
      v.className = 'cal-day empty';
      grid.appendChild(v);
    }
    for (let d = 1; d <= diasNoMes; d++) {
      const dataStr = `${prefixo}-${String(d).padStart(2, '0')}`;
      const w = datas.get(dataStr);
      const div = document.createElement(w ? 'button' : 'div');
      div.className = 'cal-day' + (w ? ' trained' : '') + (dataStr === hojeStr ? ' today' : '');
      div.textContent = d;
      if (w) {
        div.type = 'button';
        div.title = `${w.divisionName} — ${U.formatarLongo(w.date)}`;
        div.onclick = () => toast(`${U.formatarLongo(w.date)}: ${w.divisionName}`);
      }
      grid.appendChild(div);
    }
  }

  function semanasConsecutivas(a, b) {
    const [ay, aw] = a.split('-W').map(Number);
    const [by, bw] = b.split('-W').map(Number);
    if (ay === by) return bw === aw + 1;
    return by === ay + 1 && bw === 1 && aw >= 52;
  }

  function mudarMes(delta) {
    state.calMes += delta;
    if (state.calMes < 0) { state.calMes = 11; state.calAno--; }
    if (state.calMes > 11) { state.calMes = 0; state.calAno++; }
    renderCalendario();
  }

  function mesAtual() {
    const agora = new Date();
    state.calAno = agora.getFullYear();
    state.calMes = agora.getMonth();
    renderCalendario();
  }

  // =============== PERFIL ===============
  function renderPerfil() {
    if (!state.profile) return;
    const p = state.profile;

    texto('perfil-nome', p.nome);
    texto('perfil-idade', p.idade ? p.idade + ' anos' : '—');
    texto('perfil-altura', p.altura ? p.altura + ' cm' : '—');
    texto('perfil-sexo', p.sexo || '—');
    texto('perfil-email', STORAGE.getEmail() || 'conta local');

    const avatar = document.getElementById('perfil-avatar');
    if (avatar) avatar.textContent = (p.nome || 'U').trim().charAt(0).toUpperCase();

    const desde = document.getElementById('perfil-desde');
    if (desde) {
      desde.textContent = p.createdAt
        ? new Date(p.createdAt).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
        : '—';
    }

    const imc = document.getElementById('perfil-imc');
    if (imc && p.altura && p.peso) {
      const v = p.peso / Math.pow(p.altura / 100, 2);
      imc.textContent = v.toFixed(1);
      const faixa = document.getElementById('perfil-imc-faixa');
      if (faixa) {
        faixa.textContent = v < 18.5 ? 'abaixo do peso' : v < 25 ? 'peso normal'
          : v < 30 ? 'sobrepeso' : 'obesidade';
      }
    }

    valor('perfil-objetivo', p.objetivo);
    valor('perfil-dias', p.diasSemana);
    valor('perfil-peso', p.peso);

    const chk = document.getElementById('pref-tela-acesa');
    if (chk) chk.checked = state.prefs.manterTelaAcesa !== false;
    const chkSom = document.getElementById('pref-som');
    if (chkSom) chkSom.checked = state.prefs.restTimerSound !== false;
    const chkVib = document.getElementById('pref-vibrar');
    if (chkVib) chkVib.checked = state.prefs.restTimerVibrate !== false;

    // O card ficava com display:none fixo no HTML e nunca era revelado:
    // o Chart.js desenhava dentro de um contêiner de tamanho zero.
    const log = STORAGE.getWeightLog();
    const card = document.getElementById('peso-chart-card');
    if (card) {
      card.style.display = log.length > 1 ? 'block' : 'none';
      if (log.length > 1) aposLayout(() => CHARTS.renderBodyWeight('chart-peso', log));
    }
  }

  function salvarPerfil() {
    const novoObjetivo = document.getElementById('perfil-objetivo').value;
    const novosDias = parseInt(document.getElementById('perfil-dias').value, 10);
    const novoPeso = parseFloat(document.getElementById('perfil-peso').value);
    const diasAntes = state.profile.diasSemana;

    state.profile.objetivo = novoObjetivo;
    state.profile.diasSemana = novosDias;
    if (novoPeso && novoPeso !== state.profile.peso) {
      state.profile.peso = novoPeso;
      STORAGE.addWeight(novoPeso);
    }
    STORAGE.setProfile(state.profile);

    // Mudar os dias por semana e não mexer na divisão fazia a pessoa acreditar
    // que tinha migrado para um ABCDE enquanto seguia treinando ABC.
    if (novosDias !== diasAntes && DIVISIONS[novosDias]) {
      if (confirm(`Você mudou para ${novosDias} dias por semana. Gerar uma nova divisão agora? Seu histórico é mantido.`)) {
        state.division = montarDivisao(novosDias);
        STORAGE.setDivision(state.division);
        toast('Nova divisão criada!');
      }
    } else {
      toast('Perfil atualizado!');
    }
    renderPerfil();
  }

  function alternarPreferencia(chave, valorNovo) {
    state.prefs[chave] = valorNovo;
    STORAGE.setPreference(chave, valorNovo);
    if (chave === 'manterTelaAcesa' && !valorNovo) liberarTela();
  }

  // ---------- Peso corporal (sem prompt nativo) ----------
  function abrirModalPeso() {
    const input = document.getElementById('peso-input');
    input.value = state.profile && state.profile.peso ? state.profile.peso : '';
    abrirModal('modal-peso');
    setTimeout(() => input.focus(), 100);
  }

  function salvarPeso() {
    const v = parseFloat(document.getElementById('peso-input').value);
    if (!v || v < 30 || v > 300) return toast('Digite um peso entre 30 e 300 kg.');
    STORAGE.addWeight(v);
    state.profile.peso = v;
    STORAGE.setProfile(state.profile);
    fecharModal('modal-peso');
    renderPerfil();
    toast(`Peso registrado: ${v} kg`);
  }

  // =============== MEDIDAS CORPORAIS ===============
  // Peso corporal sozinho mente: 2kg a mais podem ser músculo ou gordura.
  const CAMPOS_MEDIDA = [
    { chave: 'braco', rotulo: 'Braço' },
    { chave: 'peito', rotulo: 'Peito' },
    { chave: 'cintura', rotulo: 'Cintura' },
    { chave: 'quadril', rotulo: 'Quadril' },
    { chave: 'coxa', rotulo: 'Coxa' },
    { chave: 'panturrilha', rotulo: 'Panturrilha' }
  ];

  function renderMedidas() {
    const form = document.getElementById('medidas-form');
    const lista = STORAGE.getMeasurements();
    const ultima = lista[0] || {};

    if (form && !form.dataset.pronto) {
      form.innerHTML = CAMPOS_MEDIDA.map(c => `
        <div class="field">
          <label for="med-${c.chave}">${c.rotulo} (cm)</label>
          <input type="number" id="med-${c.chave}" step="0.5" min="0" inputmode="decimal" placeholder="—">
        </div>`).join('');
      form.dataset.pronto = '1';
    }
    CAMPOS_MEDIDA.forEach(c => valor(`med-${c.chave}`, ultima[c.chave]));

    const hist = document.getElementById('medidas-historico');
    if (!hist) return;
    if (!lista.length) {
      hist.innerHTML = '<p class="muted center">Nenhuma medida registrada. Meça a cada 2 semanas, sempre no mesmo horário.</p>';
      return;
    }
    hist.innerHTML = `
      <div class="table-wrap">
        <table class="eh-table">
          <thead><tr><th>Data</th>${CAMPOS_MEDIDA.map(c => `<th>${c.rotulo}</th>`).join('')}</tr></thead>
          <tbody>${lista.map(m => `<tr>
            <td>${U.esc(U.formatarLongo(m.date))}</td>
            ${CAMPOS_MEDIDA.map(c => `<td class="num">${m[c.chave] != null ? m[c.chave] : '—'}</td>`).join('')}
          </tr>`).join('')}</tbody>
        </table>
      </div>`;

    const card = document.getElementById('medidas-chart-card');
    if (card) {
      card.style.display = lista.length > 1 ? 'block' : 'none';
      if (lista.length > 1) {
        aposLayout(() => CHARTS.renderMedidas('chart-medidas', lista, CAMPOS_MEDIDA));
      }
    }
  }

  function salvarMedidas() {
    const registro = {};
    let algum = false;
    CAMPOS_MEDIDA.forEach(c => {
      const el = document.getElementById(`med-${c.chave}`);
      if (!el) return;
      const v = parseFloat(el.value);
      if (v > 0) { registro[c.chave] = v; algum = true; }
    });
    if (!algum) return toast('Preencha pelo menos uma medida.');
    STORAGE.addMeasurement(registro);
    renderMedidas();
    toast('Medidas registradas!');
  }

  // =============== EQUIPAMENTOS ===============
  function renderEquipamentos() {
    const cont = document.getElementById('equipamentos-edit-list');
    if (!cont) return;
    const todos = [...new Set(window.EXERCISES.map(e => e.equipamento))].sort();
    cont.innerHTML = todos.map(eq => {
      const tem = state.equipment[eq];
      const qtd = window.EXERCISES.filter(e => e.equipamento === eq).length;
      return `
        <div class="eq-edit-item">
          <div class="eq-edit-info">
            <div class="eq-edit-img">${imagemEquipamento(eq)}</div>
            <div>
              <span>${U.esc(eq)}</span>
              <span class="muted small">${qtd} exercício${qtd > 1 ? 's' : ''}</span>
            </div>
          </div>
          <div class="eq-toggle" role="group" aria-label="${U.esc(eq)}">
            <button type="button" class="${tem !== false ? 'on' : ''}" data-eq="${U.esc(eq)}" data-val="1">SIM</button>
            <button type="button" class="${tem === false ? 'on' : ''}" data-eq="${U.esc(eq)}" data-val="0">NÃO</button>
          </div>
        </div>`;
    }).join('');
  }

  // Delegação em vez de onclick com aspas no atributo: nomes com apóstrofo
  // quebravam o HTML gerado.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.eq-toggle button[data-eq]');
    if (!btn) return;
    const nome = btn.dataset.eq;
    const val = btn.dataset.val === '1';
    STORAGE.setEquipmentItem(nome, val);
    state.equipment[nome] = val;
    renderEquipamentos();
  });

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

  function imagemEquipamento(nome) {
    const src = EQUIPMENT_IMAGES[nome];
    if (src) return `<img src="${U.esc(src)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:contain">`;
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><circle cx="100" cy="100" r="40" fill="#5dffd1"/><text x="100" y="112" text-anchor="middle" fill="#0f1419" font-size="34" font-weight="bold">?</text></svg>`;
  }

  // =============== BACKUP ===============
  function renderBackup() {
    const info = document.getElementById('backup-info');
    if (!info) return;
    const t = STORAGE.getWorkouts().length;
    const est = STORAGE.estadoSync();
    info.innerHTML = `
      <p><strong>${t}</strong> treino${t === 1 ? '' : 's'} • <strong>${STORAGE.getWeightLog().length}</strong> registros de peso</p>
      <p class="muted">${est.autenticado
        ? (est.pendentes ? `${est.pendentes} item(ns) aguardando envio para a nuvem.` : 'Tudo sincronizado com a nuvem.')
        : 'Você não está em uma conta: os dados vivem apenas neste aparelho.'}</p>`;
  }

  function exportarDados() {
    const json = STORAGE.exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gymtracker-backup-${U.hoje()}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('Backup exportado!');
  }

  function importarDados() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) return toast('Arquivo grande demais (máx. 10 MB).');
      const reader = new FileReader();
      reader.onload = (evt) => {
        if (!confirm('Importar vai SUBSTITUIR todos os dados atuais. Continuar?')) return;
        const r = STORAGE.importBackup(evt.target.result);
        toast(r.message);
        if (r.ok) setTimeout(() => location.reload(), 1200);
      };
      reader.onerror = () => toast('Não foi possível ler o arquivo.');
      reader.readAsText(file);
    };
    input.click();
  }

  async function apagarTudo() {
    if (!confirm('ATENÇÃO: isso apaga TODOS os seus dados, aqui e na nuvem. Continuar?')) return;
    if (!confirm('Tem certeza mesmo? Não dá para desfazer.')) return;
    await STORAGE.reset();
    toast('Dados apagados.');
    setTimeout(() => location.reload(), 800);
  }

  // =============== AUTENTICAÇÃO ===============
  function mostrarLogin() {
    document.getElementById('auth-login').style.display = 'block';
    document.getElementById('auth-register').style.display = 'none';
  }

  function mostrarCadastro() {
    document.getElementById('auth-login').style.display = 'none';
    document.getElementById('auth-register').style.display = 'block';
  }

  async function login() {
    const email = document.getElementById('auth-email').value.trim();
    const senha = document.getElementById('auth-password').value;
    if (!email || !senha) return toast('Preencha e-mail e senha.');
    const btn = document.getElementById('btn-login');
    try {
      travar(btn, 'Entrando...');
      await STORAGE.login(email, senha);
      toast('Login realizado!');
      await init();
    } catch (e) {
      toast(mensagemErroAuth(e.code));
    } finally {
      destravar(btn, 'Entrar');
    }
  }

  async function registrar() {
    const nome = document.getElementById('auth-nome').value.trim();
    const email = document.getElementById('auth-email-reg').value.trim();
    const senha = document.getElementById('auth-password-reg').value;
    if (!nome || !email || !senha) return toast('Preencha todos os campos.');
    if (senha.length < 6) return toast('A senha precisa ter no mínimo 6 caracteres.');
    const btn = document.getElementById('btn-registrar');
    try {
      travar(btn, 'Criando...');
      await STORAGE.register(email, senha, nome);
      toast('Conta criada! Vamos montar seu treino.');
      await init();
    } catch (e) {
      toast(mensagemErroAuth(e.code));
    } finally {
      destravar(btn, 'Cadastrar');
    }
  }

  async function esqueciSenha() {
    const email = document.getElementById('auth-email').value.trim();
    if (!email) return toast('Digite seu e-mail primeiro.');
    try {
      await STORAGE.resetPassword(email);
      toast('E-mail de redefinição enviado!');
    } catch (e) {
      toast(mensagemErroAuth(e.code));
    }
  }

  async function logout() {
    if (!confirm('Sair da conta? Os dados na nuvem continuam salvos.')) return;
    await STORAGE.logout();
    location.reload();
  }

  function travar(btn, txt) { if (btn) { btn.disabled = true; btn.dataset.txt = btn.textContent; btn.textContent = txt; } }
  function destravar(btn, txt) { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.txt || txt; } }

  function mensagemErroAuth(code) {
    const m = {
      'auth/user-not-found': 'Usuário não encontrado.',
      'auth/wrong-password': 'Senha incorreta.',
      'auth/email-already-in-use': 'Este e-mail já tem cadastro.',
      'auth/invalid-email': 'E-mail inválido.',
      'auth/weak-password': 'Senha muito fraca (mínimo 6 caracteres).',
      'auth/too-many-requests': 'Muitas tentativas. Tente de novo em alguns minutos.',
      'auth/invalid-credential': 'E-mail ou senha incorretos.',
      'auth/network-request-failed': 'Sem conexão. Verifique sua internet.'
    };
    return m[code] || 'Não foi possível concluir. Tente novamente.';
  }

  // =============== MODAIS ===============
  function abrirModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.style.display = 'flex';
    m.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-aberto');
  }

  function fecharModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.style.display = 'none';
    m.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal[aria-hidden="false"]')) {
      document.body.classList.remove('modal-aberto');
    }
    const ifr = m.querySelector('iframe');
    if (ifr) ifr.src = '';
  }

  document.addEventListener('click', (e) => {
    if (e.target.classList && e.target.classList.contains('modal')) fecharModal(e.target.id);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const aberto = document.querySelector('.modal[aria-hidden="false"]');
    if (aberto) fecharModal(aberto.id);
  });

  // =============== ATUALIZAÇÃO DO APP ===============
  // O service worker serve tudo do cache primeiro: sem este aviso, quem já
  // instalou nunca recebe correção nenhuma.
  function registrarAtualizacao(reg) {
    if (!reg) return;
    reg.addEventListener('updatefound', () => {
      const novo = reg.installing;
      if (!novo) return;
      novo.addEventListener('statechange', () => {
        if (novo.state === 'installed' && navigator.serviceWorker.controller) {
          state.swAguardando = novo;
          const b = document.getElementById('update-banner');
          if (b) b.style.display = 'flex';
        }
      });
    });
  }

  function aplicarAtualizacao() {
    if (state.swAguardando) state.swAguardando.postMessage({ type: 'SKIP_WAITING' });
    const b = document.getElementById('update-banner');
    if (b) b.style.display = 'none';
    setTimeout(() => location.reload(), 300);
  }

  // =============== UTILITÁRIOS DE UI ===============
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }

  /**
   * Executa depois que o layout assentou.
   * requestAnimationFrame sozinho nao serve: ele nao dispara com a pagina
   * oculta (aba em segundo plano, app minimizado), e o grafico simplesmente
   * nunca aparecia quando a pessoa voltava para a tela.
   */
  function aposLayout(fn) {
    let feito = false;
    const rodar = () => { if (feito) return; feito = true; fn(); };
    requestAnimationFrame(rodar);
    setTimeout(rodar, 150);
  }

  function texto(id, v) {
    const el = document.getElementById(id);
    if (el) el.textContent = v == null ? '—' : String(v);
  }

  function valor(id, v) {
    const el = document.getElementById(id);
    if (el && v != null) el.value = v;
  }

  // =============== API PÚBLICA ===============
  window.GymApp = {
    // onboarding
    onboardingNext, onboardingPrev, generateDivision, finishOnboarding,
    responderEquipamento, refazerPlano,
    // treino
    iniciarTreinoPorIndice, proximoExercicio, exercicioAnterior, irParaExercicio,
    abrirListaExercicios, pularExercicio, finalizarTreinoConfirm, encerrarAqui,
    descartarTreinoConfirm, retomarTreino, descartarSessaoSalva,
    adicionarSerie, removerSerie, adicionarAquecimento,
    ajustarDescanso, pularDescanso, pedirPermissaoNotificacao,
    trocarExercicio, marcarEquipamentoIndisponivel, apenasMarcarIndisponivel,
    abrirAnilhas, calcularAnilhasUI,
    fecharResumo, compartilharResumo,
    // telas
    verExercicio, alternarEvolucao, excluirTreinoConfirm,
    mudarMes, mesAtual,
    salvarPerfil, abrirModalPeso, salvarPeso, salvarMedidas, alternarPreferencia,
    exportarDados, importarDados, apagarTudo,
    // auth
    login, registrar, logout, mostrarLogin, mostrarCadastro, esqueciSenha,
    // infra
    fecharModal, aplicarAtualizacao, registrarAtualizacao
  };

})();
