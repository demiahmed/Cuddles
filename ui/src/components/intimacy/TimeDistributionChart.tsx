import { useEffect, useRef, useState } from 'react';
import { Chart, ChartConfiguration } from 'chart.js/auto';

interface TimeDistribution {
  morning: number;
  afternoon: number;
  evening: number;
  night: number;
  missing: number;
}

interface TimeDistributionChartProps {
  distribution: TimeDistribution;
}

export default function TimeDistributionChart({ distribution }: TimeDistributionChartProps) {
  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstance = useRef<Chart | null>(null);
  const [chartType, setChartType] = useState<'bar' | 'pie'>('bar');
  const isMobile = window.innerWidth < 768;

  useEffect(() => {
    if (!chartRef.current || !distribution) return;

    if (chartInstance.current) {
      chartInstance.current.destroy();
    }

    const ctx = chartRef.current.getContext('2d');
    if (!ctx) return;

    const isMobile = window.innerWidth < 768;

    const labels = ['Morning (6-11)', 'Afternoon (12-17)', 'Evening (18-21)', 'Night (22-5)', 'Missing Data'];
    const data = [
      distribution.morning,
      distribution.afternoon,
      distribution.evening,
      distribution.night,
      distribution.missing
    ];

    const colors = [
      'rgba(79, 184, 196, 0.75)',   // morning - ovulation cyan
      'rgba(63, 184, 122, 0.75)',   // afternoon - wellness green
      'rgba(221, 74, 46, 0.75)',    // evening - accent coral
      'rgba(195, 79, 201, 0.75)',   // night - intimacy magenta
      'rgba(138, 131, 160, 0.5)'    // missing - neutral
    ];

    const borderColors = [
      '#4fb8c4',  // morning
      '#3fb87a',  // afternoon
      '#dd4a2e',  // evening
      '#c34fc9',  // night
      '#8a83a0'   // missing
    ];

    const config: ChartConfiguration = {
      type: chartType,
      data: {
        labels,
        datasets: [{
          label: 'Sex Entries',
          data,
          backgroundColor: colors,
          borderColor: borderColors,
          borderWidth: 2,
          borderRadius: chartType === 'bar' ? 4 : 0,
          borderSkipped: false,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: chartType === 'pie' && !isMobile,
            position: 'bottom' as const,
            labels: {
              padding: 15,
              usePointStyle: true,
              font: { size: 11 },
              color: '#b3abc4'
            }
          },
          tooltip: {
            callbacks: {
              label: (context: any) => {
                const value = chartType === 'bar' ? context.parsed.y : context.parsed;
                const total = data.reduce((sum, val) => sum + val, 0);
                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : '0';
                return `${value} entries (${percentage}%)`;
              }
            },
            backgroundColor: 'rgba(18, 19, 22, 0.95)',
            titleColor: '#fff',
            bodyColor: '#fff',
            borderColor: '#c34fc9',
            borderWidth: 1,
            cornerRadius: 8,
            displayColors: true,
            titleFont: { size: 12, weight: 'bold' },
            bodyFont: { size: 11 }
          },
        },
        scales: chartType === 'bar' ? {
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0,
              color: '#8a83a0',
              font: { size: isMobile ? 10 : 11 }
            },
            grid: {
              display: true,
              color: 'rgba(255, 255, 255, 0.07)'
            }
          },
          x: {
            ticks: {
              color: '#8a83a0',
              font: { size: isMobile ? 10 : 11 }
            },
            grid: {
              display: false
            }
          }
        } : undefined,
      },
    };

    chartInstance.current = new Chart(ctx, config);

    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
      }
    };
  }, [distribution, chartType]);

  const total = Object.values(distribution).reduce((sum, val) => sum + val, 0);

  return (
    <div className="bg-app-surface border border-app-border p-4 rounded-[18px]">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
        <h4 className="font-display text-base font-semibold text-ink">
          Time of Day Distribution
        </h4>

        <div className="flex gap-2">
          <button
            onClick={() => setChartType('bar')}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 border ${
              chartType === 'bar'
                ? 'bg-intimacy text-white border-transparent'
                : 'bg-app-surface2 text-ink-dim border-app-border hover:bg-app-border'
            }`}
          >
            Bars
          </button>
          <button
            onClick={() => setChartType('pie')}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 border ${
              chartType === 'pie'
                ? 'bg-intimacy text-white border-transparent'
                : 'bg-app-surface2 text-ink-dim border-app-border hover:bg-app-border'
            }`}
          >
            Pie
          </button>
        </div>
      </div>

      <div className="mb-3">
        <p className="text-xs text-ink-faint text-center">
          Total entries: {total}
        </p>
      </div>

      {total === 0 ? (
        <div className="h-64 flex items-center justify-center text-ink-faint">
          <div className="text-center">
            <p>No time data available</p>
            <p className="text-sm">Add entries with time information to see distribution</p>
          </div>
        </div>
      ) : (
        <div className="relative h-64 sm:h-80 lg:h-96 overflow-hidden">
          <canvas
            ref={chartRef}
            style={{
              touchAction: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none'
            }}
          />
        </div>
      )}

      {/* Legend for mobile pie chart */}
      {chartType === 'pie' && isMobile && total > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-ovulation"></div>
            <span>Morning: {distribution.morning}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-wellness"></div>
            <span>Afternoon: {distribution.afternoon}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-accent"></div>
            <span>Evening: {distribution.evening}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-intimacy"></div>
            <span>Night: {distribution.night}</span>
          </div>
          <div className="flex items-center gap-2 col-span-2">
            <div className="w-3 h-3 rounded-full bg-ink-faint"></div>
            <span>Missing: {distribution.missing}</span>
          </div>
        </div>
      )}
    </div>
  );
}