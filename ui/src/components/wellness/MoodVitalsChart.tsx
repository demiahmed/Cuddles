'use client';

import { useEffect, useRef } from 'react';
import { Chart, ChartConfiguration } from 'chart.js/auto';
import zoomPlugin from 'chartjs-plugin-zoom';
import { WellnessEntry } from '@/types/wellness';

Chart.register(zoomPlugin);

interface Props {
  entries: WellnessEntry[];
}

export default function MoodVitalsChart({ entries }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current || entries.length === 0) return;

    const labels = entries.map((e) => {
      const d = new Date(e.date + 'T00:00:00');
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });

    // Thin out point markers as density grows so lines don't turn into a solid blob
    const pointRadius = entries.length > 45 ? 0 : entries.length > 20 ? 2 : 4;

    const config: ChartConfiguration = {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Mood',
            data: entries.map((e) => e.mood_score),
            borderColor: '#dd4a2e',
            backgroundColor: 'rgba(221,74,46,0.10)',
            fill: true,
            tension: 0.4,
            pointRadius,
            pointHoverRadius: 5,
            pointBackgroundColor: '#dd4a2e',
            borderWidth: 2,
            spanGaps: true,
          },
          {
            label: 'Energy',
            data: entries.map((e) => e.energy_level),
            borderColor: '#4fb8c4',
            backgroundColor: 'transparent',
            fill: false,
            tension: 0.4,
            pointRadius,
            pointHoverRadius: 5,
            pointBackgroundColor: '#4fb8c4',
            borderWidth: 2,
            borderDash: [4, 3],
            spanGaps: true,
          },
          {
            label: 'Stress',
            data: entries.map((e) => e.stress_level),
            borderColor: '#c34fc9',
            backgroundColor: 'transparent',
            fill: false,
            tension: 0.4,
            pointRadius,
            pointHoverRadius: 5,
            pointBackgroundColor: '#c34fc9',
            borderWidth: 2,
            borderDash: [2, 4],
            spanGaps: true,
          },
          {
            label: 'Partner',
            data: entries.map((e) => e.partner_rating),
            borderColor: '#3fb87a',
            backgroundColor: 'transparent',
            fill: false,
            tension: 0.4,
            pointRadius,
            pointHoverRadius: 5,
            pointBackgroundColor: '#3fb87a',
            borderWidth: 2,
            borderDash: [6, 3],
            spanGaps: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { size: 11 }, usePointStyle: true, padding: 12, color: '#b3abc4' } },
          tooltip: {
            mode: 'index', intersect: false,
            backgroundColor: 'rgba(18, 19, 22, 0.95)', titleColor: '#fff', bodyColor: '#fff',
            borderColor: '#dd4a2e', borderWidth: 1, cornerRadius: 8,
          },
          zoom: {
            pan: { enabled: true, mode: 'x' },
            zoom: {
              wheel: { enabled: true },
              pinch: { enabled: true },
              mode: 'x',
            },
            limits: { x: { minRange: 5 } },
          },
        },
        scales: {
          y: {
            min: 0, max: 5,
            ticks: { stepSize: 1, font: { size: 10 }, color: '#8a83a0' },
            grid: { color: 'rgba(255,255,255,0.07)' },
          },
          x: { ticks: { font: { size: 10 }, maxTicksLimit: 10, color: '#8a83a0' }, grid: { color: 'rgba(255,255,255,0.07)' } },
        },
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
      },
    };

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, config);
    return () => { chartRef.current?.destroy(); chartRef.current = null; };
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-ink-faint text-sm">
        No data yet — log a few days to see trends.
      </div>
    );
  }

  return (
    <div className="bg-app-surface border border-app-border rounded-[18px] p-3 h-60">
      <canvas ref={canvasRef} />
    </div>
  );
}
