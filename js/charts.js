/**
 * CHARTS.JS - Wrapper sobre Chart.js
 * -----------------------------------
 * Centraliza criação e configuração dos gráficos.
 * As datas passam todas por GYM.formatarCurto: `new Date('2026-08-26')` é lido
 * como meia-noite UTC e, no Brasil, era rotulado como dia 25.
 *
 * Dependência externa: Chart.js (CDN, com degradação silenciosa se faltar).
 */

const CHARTS = (() => {
  'use strict';

  const instances = {};

  const COLORS = {
    primary: '#5dffd1',
    secondary: '#7c83ff',
    accent: '#ff6b9d',
    warning: '#ffb547',
    success: '#7cffb2',
    danger: '#ff6b6b',
    text: '#e6e9ef',
    textMuted: '#8a92a6',
    grid: 'rgba(255,255,255,0.06)',
    bg: 'rgba(93,255,209,0.15)'
  };

  const PALETA = [
    COLORS.primary, COLORS.secondary, COLORS.accent, COLORS.warning,
    COLORS.success, COLORS.danger, '#b388ff', '#ffd54f', '#4dd0e1',
    '#f48fb1', '#a5d6a7', '#ffab91'
  ];

  function disponivel() {
    if (typeof Chart === 'undefined') {
      console.warn('[Charts] Chart.js não carregou; gráficos desativados.');
      return false;
    }
    return true;
  }

  function fmt(d) {
    return (window.GYM && window.GYM.formatarCurto) ? window.GYM.formatarCurto(d) : d;
  }

  function defaultOptions(extra = {}) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: 'index' },
      plugins: {
        legend: {
          labels: { color: COLORS.text, font: { family: 'Inter, system-ui, sans-serif', size: 12 }, boxWidth: 12 }
        },
        tooltip: {
          backgroundColor: 'rgba(15, 20, 25, 0.95)',
          titleColor: COLORS.primary,
          bodyColor: COLORS.text,
          borderColor: COLORS.primary,
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8
        }
      },
      scales: {
        x: { ticks: { color: COLORS.textMuted, font: { size: 11 } }, grid: { color: COLORS.grid } },
        y: { ticks: { color: COLORS.textMuted, font: { size: 11 } }, grid: { color: COLORS.grid }, beginAtZero: true }
      },
      ...extra
    };
  }

  function destroy(id) {
    if (instances[id]) {
      try { instances[id].destroy(); } catch (e) {}
      delete instances[id];
    }
  }

  function destroyAll() {
    Object.keys(instances).forEach(destroy);
  }

  function preparar(canvasId) {
    if (!disponivel()) return null;
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;
    // Chart.js desenha em 0x0 se o contêiner estiver oculto: não vale o gasto.
    if (!ctx.offsetParent && ctx.offsetWidth === 0) return null;
    return ctx;
  }

  /** Linha: evolução de carga máxima por sessão, com média móvel. */
  function renderWeightEvolution(canvasId, sessions) {
    const ctx = preparar(canvasId);
    if (!ctx || !sessions || !sessions.length) return;

    const dados = sessions.slice().reverse().map(s => ({
      x: fmt(s.date),
      y: (s.series || []).reduce((acc, cur) =>
        Math.max(acc, cur.aquecimento ? 0 : (parseFloat(cur.peso) || 0)), 0)
    }));

    const tendencia = dados.map((p, i, arr) => {
      const fatia = arr.slice(Math.max(0, i - 2), i + 1);
      return fatia.reduce((s, e) => s + e.y, 0) / fatia.length;
    });

    instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: dados.map(d => d.x),
        datasets: [
          {
            label: 'Carga máxima (kg)',
            data: dados.map(d => d.y),
            borderColor: COLORS.primary,
            backgroundColor: COLORS.bg,
            borderWidth: 3,
            pointBackgroundColor: COLORS.primary,
            pointBorderColor: '#0f1419',
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.3,
            fill: true
          },
          {
            label: 'Tendência',
            data: tendencia,
            borderColor: COLORS.secondary,
            borderDash: [5, 5],
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.4,
            fill: false
          }
        ]
      },
      options: defaultOptions({
        scales: {
          x: { ticks: { color: COLORS.textMuted }, grid: { color: COLORS.grid } },
          y: { ticks: { color: COLORS.textMuted }, grid: { color: COLORS.grid }, beginAtZero: false }
        }
      })
    });
  }

  /** Barras: treinos por mês nos últimos 6 meses. */
  function renderMonthlyWorkouts(canvasId, workouts) {
    const ctx = preparar(canvasId);
    if (!ctx) return;

    const agora = new Date();
    const meses = [], contagens = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      meses.push(d.toLocaleDateString('pt-BR', { month: 'short' }));
      contagens.push((workouts || []).filter(w => w.date && w.date.startsWith(chave)).length);
    }

    instances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: meses,
        datasets: [{ label: 'Treinos', data: contagens, backgroundColor: COLORS.primary, borderRadius: 8 }]
      },
      options: defaultOptions({ plugins: { legend: { display: false } } })
    });
  }

  /** Rosca: distribuição de SÉRIES por grupo muscular (não de exercícios). */
  function renderMuscleDistribution(canvasId, workouts) {
    const ctx = preparar(canvasId);
    if (!ctx) return;

    const mapa = {};
    (workouts || []).forEach(w => (w.exercises || []).forEach(ex => {
      const def = (window.EXERCISES || []).find(e => e.id === ex.exerciseId);
      if (!def) return;
      const series = (ex.series || []).filter(s => s.feito && !s.aquecimento).length;
      if (series) mapa[def.grupo] = (mapa[def.grupo] || 0) + series;
    }));

    const labels = Object.keys(mapa);
    if (!labels.length) return;

    instances[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: Object.values(mapa),
          backgroundColor: PALETA,
          borderColor: '#0f1419',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: COLORS.text, font: { size: 11 }, padding: 10, boxWidth: 12 } },
          tooltip: {
            backgroundColor: 'rgba(15,20,25,0.95)', titleColor: COLORS.primary, bodyColor: COLORS.text,
            callbacks: { label: (c) => ` ${c.label}: ${c.parsed} séries` }
          }
        }
      }
    });
  }

  /**
   * Barras horizontais: séries por grupo muscular na semana atual,
   * contra a faixa recomendada de 10 a 20 séries semanais.
   * É a métrica que treinador acompanha de verdade — e a que denuncia
   * na hora um plano desequilibrado.
   */
  function renderVolumeSemanal(canvasId, workouts, exercicios) {
    const ctx = preparar(canvasId);
    if (!ctx || !window.GYM) return;

    const semanaAtual = window.GYM.chaveSemana(window.GYM.hoje());
    const mapa = {};
    (workouts || []).forEach(w => {
      if (window.GYM.chaveSemana(w.date) !== semanaAtual) return;
      (w.exercises || []).forEach(ex => {
        const def = (exercicios || []).find(e => e.id === ex.exerciseId);
        if (!def) return;
        const series = (ex.series || []).filter(s => s.feito && !s.aquecimento).length;
        if (series) mapa[def.grupo] = (mapa[def.grupo] || 0) + series;
      });
    });

    const grupos = Object.keys(mapa).sort((a, b) => mapa[b] - mapa[a]);
    const aviso = document.getElementById(canvasId + '-vazio');
    if (!grupos.length) {
      if (aviso) aviso.style.display = 'block';
      return;
    }
    if (aviso) aviso.style.display = 'none';

    const valores = grupos.map(g => mapa[g]);
    const cores = valores.map(v =>
      v < 10 ? COLORS.warning : (v > 20 ? COLORS.danger : COLORS.success));

    instances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: grupos,
        datasets: [{ label: 'Séries nesta semana', data: valores, backgroundColor: cores, borderRadius: 6 }]
      },
      options: defaultOptions({
        indexAxis: 'y',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(15,20,25,0.95)', titleColor: COLORS.primary, bodyColor: COLORS.text,
            callbacks: {
              label: (c) => {
                const v = c.parsed.x;
                const nota = v < 10 ? 'abaixo do recomendado' : v > 20 ? 'acima do recomendado' : 'na faixa ideal';
                return ` ${v} séries — ${nota} (10 a 20)`;
              }
            }
          }
        },
        scales: {
          x: { ticks: { color: COLORS.textMuted, stepSize: 5 }, grid: { color: COLORS.grid }, beginAtZero: true },
          y: { ticks: { color: COLORS.text }, grid: { display: false } }
        }
      })
    });
  }

  /** Linha: evolução do peso corporal. */
  function renderBodyWeight(canvasId, log) {
    const ctx = preparar(canvasId);
    if (!ctx || !log || !log.length) return;

    const ordenado = log.slice().reverse();
    instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ordenado.map(e => fmt(e.date)),
        datasets: [{
          label: 'Peso (kg)',
          data: ordenado.map(e => e.weight),
          borderColor: COLORS.accent,
          backgroundColor: 'rgba(255,107,157,0.15)',
          borderWidth: 3,
          pointBackgroundColor: COLORS.accent,
          pointRadius: 4,
          tension: 0.3,
          fill: true
        }]
      },
      options: defaultOptions({
        scales: {
          x: { ticks: { color: COLORS.textMuted }, grid: { color: COLORS.grid } },
          y: { ticks: { color: COLORS.textMuted }, grid: { color: COLORS.grid }, beginAtZero: false }
        }
      })
    });
  }

  /** Linhas múltiplas: circunferências corporais ao longo do tempo. */
  function renderMedidas(canvasId, lista, campos) {
    const ctx = preparar(canvasId);
    if (!ctx || !lista || lista.length < 2) return;

    const ordenado = lista.slice().reverse();
    const datasets = campos
      .map((c, i) => ({
        label: c.rotulo,
        data: ordenado.map(m => m[c.chave] != null ? m[c.chave] : null),
        borderColor: PALETA[i % PALETA.length],
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.3,
        spanGaps: true
      }))
      .filter(ds => ds.data.some(v => v != null));

    if (!datasets.length) return;

    instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: { labels: ordenado.map(m => fmt(m.date)), datasets },
      options: defaultOptions({
        scales: {
          x: { ticks: { color: COLORS.textMuted }, grid: { color: COLORS.grid } },
          y: { ticks: { color: COLORS.textMuted, callback: v => v + ' cm' }, grid: { color: COLORS.grid }, beginAtZero: false }
        }
      })
    });
  }

  return {
    renderWeightEvolution,
    renderMonthlyWorkouts,
    renderMuscleDistribution,
    renderVolumeSemanal,
    renderBodyWeight,
    renderMedidas,
    destroy,
    destroyAll
  };
})();

if (typeof window !== 'undefined') {
  window.CHARTS = CHARTS;
}
