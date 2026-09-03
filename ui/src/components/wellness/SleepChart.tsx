'use client';

import { useEffect, useRef } from 'react';
import { Chart, ChartConfiguration } from 'chart.js/auto';
import zoomPlugin from 'chartjs-plugin-zoom';
import { WellnessEntry } from '@/types/wellness';

Chart.register(zoomPlugin);

interface Props {
  entries: WellnessEntry[];
}

export default function SleepChart({ entries }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  const sleepEntries = entries.filter(
    (e) => e.sleep_hours !== null || e.sleep_quality !== null
  );

  useEffect(() => {
    if (!canvasRef.current || sleepEntries.length === 0) return;

    const labels = sleepEntries.map((e) => {
      const d = new Date(e.date + 'T00:00:00');
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });

    const pointRadius = sleepEntries.length > 45 ? 0 : sleepEntries.length > 20 ? 2 : 4;

    const config: ChartConfiguration = {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Hours slept',
            data: sleepEntries.map((e) => e.sleep_hours),
            borderColor: '#3fb87a',
            backgroundColor: 'rgba(63,184,122,0.12)',
            fill: true,
            tension: 0.4,
            pointRadius,
            pointHoverRadius: 5,
            pointBackgroundColor: '#3fb87a',
            borderWidth: 2,
            yAxisID: 'yHours',
            spanGaps: true,
          },
          {
            label: 'Sleep quality',
            data: sleepEntries.map((e) => e.sleep_quality),
            borderColor: '#dd4a2e',
            backgroundColor: 'transparent',
            fill: false,
            tension: 0.4,
            pointRadius,
            pointHoverRadius: 5,
            pointBackgroundColor: '#dd4a2e',
            borderWidth: 2,
            borderDash: [4, 3],
            yAxisID: 'yQuality',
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
            borderColor: '#3fb87a', borderWidth: 1, cornerRadius: 8,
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
          yHours: {
            position: 'left',
            min: 0, max: 12,
            ticks: { stepSize: 2, font: { size: 10 }, color: '#8a83a0' },
            title: { display: true, text: 'Hours', font: { size: 10 }, color: '#8a83a0' },
            grid: { color: 'rgba(255,255,255,0.07)' },
          },
          yQuality: {
            position: 'right',
            min: 0, max: 5,
            ticks: { stepSize: 1, font: { size: 10 }, color: '#8a83a0' },
            title: { display: true, text: 'Quality (1-5)', font: { size: 10 }, color: '#8a83a0' },
            grid: { drawOnChartArea: false },
          },
          x: { ticks: { font: { size: 10 }, maxTicksLimit: 10, color: '#8a83a0' }, grid: { color: 'rgba(255,255,255,0.07)' } },
        },
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
      },
    };

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, config);
    return () => { chartRef.current?.destroy(); chartRef.current = null; };
  }, [sleepEntries]);

  if (sleepEntries.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-ink-faint text-sm">
        Log sleep data to see your patterns.
      </div>
    );
  }

  return (
    <div className="bg-app-surface border border-app-border rounded-[18px] p-3 h-60">
      <canvas ref={canvasRef} />
    </div>
  );
}
