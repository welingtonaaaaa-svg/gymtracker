/**
 * UTILS.JS - Utilitários compartilhados do GymTracker
 * ---------------------------------------------------
 * Reúne o que antes estava espalhado (ou errado) em vários arquivos:
 *
 *  - Datas SEMPRE no fuso local. `new Date().toISOString()` converte para UTC
 *    e no Brasil (UTC-3) joga todo treino depois das 21h para o dia seguinte;
 *    `new Date('2026-08-26')` é lido como meia-noite UTC e exibido como dia 25.
 *    Todo o app passa por aqui para não repetir esses dois erros.
 *  - Escape de HTML para interpolação segura em template strings.
 *  - Cálculo de anilhas, 1RM estimado, progressão dupla e aquecimento.
 */

const GYM = (() => {
  'use strict';

  // =============== DATAS (sempre no fuso local) ===============

  /** Converte um Date para a chave 'YYYY-MM-DD' no fuso LOCAL. */
  function chaveData(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** A data de hoje como 'YYYY-MM-DD' local. */
  function hoje() {
    return chaveData(new Date());
  }

  /** Lê 'YYYY-MM-DD' como meia-noite LOCAL (e não UTC). */
  function lerData(str) {
    if (!str) return null;
    if (str instanceof Date) return str;
    const partes = String(str).slice(0, 10).split('-').map(Number);
    if (partes.length !== 3 || partes.some(isNaN)) {
      const d = new Date(str);
      return isNaN(d) ? null : d;
    }
    return new Date(partes[0], partes[1] - 1, partes[2]);
  }

  /** Soma (ou subtrai) dias a uma chave 'YYYY-MM-DD'. */
  function somarDias(str, dias) {
    const d = lerData(str);
    if (!d) return str;
    d.setDate(d.getDate() + dias);
    return chaveData(d);
  }

  /** Diferença em dias inteiros entre duas chaves 'YYYY-MM-DD'. */
  function diffDias(a, b) {
    const da = lerData(a), db = lerData(b);
    if (!da || !db) return 0;
    da.setHours(12, 0, 0, 0);
    db.setHours(12, 0, 0, 0);
    return Math.round((da - db) / 86400000);
  }

  /** 'seg., 26 de ago.' */
  function formatarLongo(str) {
    const d = lerData(str);
    if (!d) return str || '';
    return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
  }

  /** '26/08' */
  function formatarCurto(str) {
    const d = lerData(str);
    if (!d) return str || '';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }

  /** 'quinta-feira, 28 de agosto' */
  function formatarExtenso(date = new Date()) {
    return date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  /** 'Agosto de 2026' */
  function formatarMesAno(ano, mes) {
    const s = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /** Chave 'YYYY-Www' da semana ISO — usada para metas semanais. */
  function chaveSemana(str) {
    const d = lerData(str);
    if (!d) return '';
    const alvo = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    alvo.setDate(alvo.getDate() + 3 - ((alvo.getDay() + 6) % 7));
    const primeira = new Date(alvo.getFullYear(), 0, 4);
    primeira.setDate(primeira.getDate() + 3 - ((primeira.getDay() + 6) % 7));
    const semana = 1 + Math.round((alvo - primeira) / (7 * 86400000));
    return `${alvo.getFullYear()}-W${String(semana).padStart(2, '0')}`;
  }

  /** '1h 24min' a partir de milissegundos. */
  function formatarDuracao(ms) {
    if (!ms || ms < 0) ms = 0;
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return h > 0 ? `${h}h ${m}min` : `${m}min`;
  }

  /** 'MM:SS' a partir de segundos. */
  function formatarRelogio(seg) {
    seg = Math.max(0, Math.round(seg));
    const m = Math.floor(seg / 60);
    const s = seg % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // =============== TEXTO ===============

  /** Escapa HTML. Obrigatório em qualquer interpolação vinda de dado do usuário. */
  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Normaliza para busca: minúsculas, sem acento. */
  function normalizar(txt) {
    return String(txt || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
  }

  // =============== NÚMEROS DE TREINO ===============

  /** Média das repetições de uma faixa como '8-12' -> 10. */
  function mediaReps(reps) {
    if (typeof reps === 'number') return reps;
    const nums = String(reps || '').match(/\d+/g);
    if (!nums || !nums.length) return 0;
    return nums.reduce((a, n) => a + parseInt(n, 10), 0) / nums.length;
  }

  /** 1RM estimado pela fórmula de Epley. */
  function estimar1RM(peso, reps) {
    const r = parseInt(reps, 10);
    if (!peso || !r || r < 1) return 0;
    if (r === 1) return Math.round(peso);
    return Math.round(peso * (1 + r / 30));
  }

  /** Volume de uma lista de séries (kg x reps), ignorando aquecimento. */
  function volumeSeries(series) {
    return (series || []).reduce((acc, s) => {
      if (s.aquecimento) return acc;
      const reps = parseInt(s.reps, 10) || 0;
      return acc + (parseFloat(s.peso) || 0) * reps;
    }, 0);
  }

  /** Séries efetivas (sem aquecimento) marcadas como feitas. */
  function seriesValidas(series) {
    return (series || []).filter(s => !s.aquecimento && s.feito);
  }

  // =============== ANILHAS ===============

  const ANILHAS_PADRAO = [20, 15, 10, 5, 2.5, 2, 1.5, 1];

  /**
   * Distribuição de anilhas por lado.
   * Retorna { possivel, barra, porLado: [20, 10, 5], sobra }.
   */
  function calcularAnilhas(pesoTotal, pesoBarra = 20, disponiveis = ANILHAS_PADRAO) {
    const alvo = pesoTotal - pesoBarra;
    if (alvo < 0) return { possivel: false, barra: pesoBarra, porLado: [], sobra: alvo };
    let porLado = alvo / 2;
    const usadas = [];
    const ordenadas = disponiveis.slice().sort((a, b) => b - a);
    for (const a of ordenadas) {
      while (porLado >= a - 0.001) {
        usadas.push(a);
        porLado -= a;
      }
    }
    return {
      possivel: porLado < 0.001,
      barra: pesoBarra,
      porLado: usadas,
      sobra: Math.round(porLado * 2 * 100) / 100
    };
  }

  // =============== PROGRESSÃO ===============

  /** Salto de carga adequado ao movimento. */
  function incrementoDeCarga(exercicio) {
    const grupo = exercicio.grupo;
    const eq = exercicio.equipamento;
    if (['Pernas', 'Glúteos'].includes(grupo)) return 5;
    if (['Ombros', 'Bíceps', 'Tríceps', 'Antebraço'].includes(grupo)) return 1;
    if (eq === 'Halteres') return 2;
    return 2.5;
  }

  /**
   * Progressão dupla: sobe repetições dentro da faixa antes de somar peso.
   * Devolve null quando não há histórico suficiente.
   */
  function sugerirProgressao(exercicio, ultimaSessao) {
    if (!ultimaSessao || !ultimaSessao.series) return null;
    const validas = ultimaSessao.series.filter(s => !s.aquecimento && s.peso > 0 && s.reps);
    if (!validas.length) return null;

    const pesoMax = validas.reduce((a, s) => Math.max(a, parseFloat(s.peso) || 0), 0);
    const faixa = String(exercicio.reps || '').match(/\d+/g) || [];
    const repsMax = parseInt(faixa[1], 10) || parseInt(faixa[0], 10) || 10;

    const noTopo = validas.every(s =>
      (parseFloat(s.peso) || 0) >= pesoMax && (parseInt(s.reps, 10) || 0) >= repsMax
    );
    if (noTopo) {
      const passo = incrementoDeCarga(exercicio);
      const novo = Math.round((pesoMax + passo) * 10) / 10;
      return { tipo: 'peso', peso: novo, texto: `Suba para ${novo}kg` };
    }

    const repsMinFeitas = validas.reduce((a, s) => Math.min(a, parseInt(s.reps, 10) || 0), 999);
    if (repsMinFeitas < repsMax) {
      return {
        tipo: 'reps',
        peso: pesoMax,
        texto: `Mantenha ${pesoMax}kg e busque ${Math.min(repsMinFeitas + 1, repsMax)} reps`
      };
    }
    return { tipo: 'manter', peso: pesoMax, texto: `Repita ${pesoMax}kg` };
  }

  /**
   * Detecta estagnação: carga máxima sem subir nas últimas N sessões.
   * `historico` vem em ordem decrescente de data.
   */
  function detectarEstagnacao(historico, minSessoes = 3) {
    if (!historico || historico.length < minSessoes) return null;
    const maximos = historico.slice(0, minSessoes).map(h =>
      (h.series || []).reduce((a, s) => Math.max(a, s.aquecimento ? 0 : (parseFloat(s.peso) || 0)), 0)
    );
    if (maximos.some(m => m <= 0)) return null;
    const teto = Math.max(...maximos);
    const estagnado = maximos.every(m => m >= teto - 0.01);
    if (!estagnado) return null;
    return { sessoes: minSessoes, peso: teto };
  }

  /**
   * Séries de aquecimento a partir da carga alvo (rampa 40/60/80%).
   * Só faz sentido acima de 40kg e fora de exercícios de peso corporal.
   */
  function gerarAquecimento(pesoAlvo, exercicio) {
    if (!pesoAlvo || pesoAlvo < 40) return [];
    if (exercicio && exercicio.equipamento === 'Peso corporal') return [];
    const minimo = exercicio && exercicio.equipamento === 'Barra' ? 20 : 2;
    const arredonda = p => Math.max(minimo, Math.round(p / 2.5) * 2.5);
    return [
      { pct: 0.4, reps: '8' },
      { pct: 0.6, reps: '5' },
      { pct: 0.8, reps: '3' }
    ].map((r, i) => ({
      idx: i,
      peso: arredonda(pesoAlvo * r.pct),
      reps: r.reps,
      feito: false,
      aquecimento: true
    }));
  }

  return {
    chaveData, hoje, lerData, somarDias, diffDias,
    formatarLongo, formatarCurto, formatarExtenso, formatarMesAno,
    chaveSemana, formatarDuracao, formatarRelogio,
    esc, normalizar,
    mediaReps, estimar1RM, volumeSeries, seriesValidas,
    ANILHAS_PADRAO, calcularAnilhas,
    incrementoDeCarga, sugerirProgressao, detectarEstagnacao, gerarAquecimento
  };
})();

if (typeof window !== 'undefined') window.GYM = GYM;
