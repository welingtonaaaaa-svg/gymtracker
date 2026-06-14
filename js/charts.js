/**
 * CHARTS.JS - Wrapper sobre Chart.js
 * -----------------------------------
 * Centraliza criação e configuração dos gráficos
 * para manter consistência visual e facilitar troca
 * futura de biblioteca.
 *
 * Dependência externa: Chart.js (carregado via CDN).
 */

const CHARTS = (() => {
  'use strict';

  // Instâncias ativas (para destruir antes de recriar)
  const instances = {};

  // Paleta de cores (tema escuro)
  const COLORS = {
    primary: '#5dffd1',     // verde-água vibrante
    secondary: '#7c83ff',   // azul claro
    accent: '#ff6b9d',      // rosa
    warning: '#ffb547',     // laranja
    success: '#7cffb2',
    danger: '#ff6b6b',
    text: '#e6e9ef',
    textMuted: '#8a92a6',
    grid: 'rgba(255,255,255,0.06)',
    bg: 'rgba(93,255,209,0.15)'
  };

  /**
   * Configuração padrão para todos os gráficos.
   */
  function defaultOptions(extra = {}) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: COLORS.text,
            font: { family: 'Inter, system-ui, sans-serif', size: 12 }
          }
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
        x: {
          ticks: { color: COLORS.textMuted, font: { size: 11 } },
          grid: { color: COLORS.grid, drawBorder: false }
        },
        y: {
          ticks: { color: COLORS.textMuted, font: { size: 11 } },
          grid: { color: COLORS.grid, drawBorder: false },
          beginAtZero: true
        }
      },
      ...extra
    };
  }

  /**
   * Destrói uma instância de gráfico antes de recriar.
   */
  function destroy(id) {
    if (instances[id]) {
      instances[id].destroy();
      delete instances[id];
    }
  }

  /**
   * Gráfico de linha: evolução de carga ao longo do tempo.
   * @param canvasId - id do elemento <canvas>
   * @param sessions - [{ date: '2026-05-12', series: [{peso, reps}, ...] }]
   */
  function renderWeightEvolution(canvasId, sessions) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    // Calcula o peso máximo por sessão
    const data = sessions
      .slice()
      .reverse() // ordem cronológica crescente
      .map((s) => {
        const maxPeso = s.series.reduce((acc, cur) => Math.max(acc, cur.peso || 0), 0);
        return {
          x: formatShortDate(s.date),
          y: maxPeso
        };
      });

    // Linha de tendência (média móvel 3 sessões)
    const trend = data.map((p, i, arr) => {
      const start = Math.max(0, i - 2);
      const slice = arr.slice(start, i + 1);
      const avg = slice.reduce((s, e) => s + e.y, 0) / slice.length;
      return avg;
    });

    instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.map(d => d.x),
        datasets: [
          {
            label: 'Carga máxima (kg)',
            data: data.map(d => d.y),
            borderColor: COLORS.primary,
            backgroundColor: COLORS.bg,
            borderWidth: 3,
            pointBackgroundColor: COLORS.primary,
            pointBorderColor: '#fff',
            pointRadius: 5,
            tension: 0.3,
            fill: true
          },
          {
            label: 'Tendência (média móvel)',
            data: trend,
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

  /**
   * Gráfico de barras: treinos por mês.
   * @param canvasId
   * @param workouts - array de workouts
   */
  function renderMonthlyWorkouts(canvasId, workouts) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const now = new Date();
    const months = [];
    const counts = [];

    // Últimos 6 meses
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short' });
      months.push(label);
      counts.push(workouts.filter(w => w.date && w.date.startsWith(key)).length);
    }

    instances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: months,
        datasets: [{
          label: 'Treinos',
          data: counts,
          backgroundColor: COLORS.primary,
          borderRadius: 8
        }]
      },
      options: defaultOptions({
        plugins: { legend: { display: false } }
      })
    });
  }

  /**
   * Gráfico de pizza: distribuição por grupo muscular.
   */
  function renderMuscleDistribution(canvasId, workouts) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const map = {};
    workouts.forEach(w => {
      (w.exercises || []).forEach(ex => {
        const def = window.EXERCISES.find(e => e.id === ex.exerciseId);
        if (def) {
          map[def.grupo] = (map[def.grupo] || 0) + 1;
        }
      });
    });

    const labels = Object.keys(map);
    const data = Object.values(map);

    instances[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: [
            COLORS.primary, COLORS.secondary, COLORS.accent,
            COLORS.warning, COLORS.success, COLORS.danger,
            '#b388ff', '#ffd54f', '#4dd0e1'
          ],
          borderColor: '#0f1419',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: COLORS.text,
              font: { size: 11 },
              padding: 10
            }
          }
        }
      }
    });
  }

  /**
   * Gráfico de linha: evolução do peso corporal.
   */
  function renderBodyWeight(canvasId, log) {
    destroy(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const ordered = log.slice().reverse();

    instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ordered.map(e => formatShortDate(e.date)),
        datasets: [{
          label: 'Peso (kg)',
          data: ordered.map(e => e.weight),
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
          y: { ticks: { color: COLORS.textMuted }, grid: { color: COLORS.grid } }
        }
      })
    });
  }

  // =============== HELPERS ===============
  function formatShortDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }

  // =============== EXPORTAÇÃO ===============
  return {
    renderWeightEvolution,
    renderMonthlyWorkouts,
    renderMuscleDistribution,
    renderBodyWeight,
    destroy
  };
})();

if (typeof window !== 'undefined') {
  window.CHARTS = CHARTS;
}
