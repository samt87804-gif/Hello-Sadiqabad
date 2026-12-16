import React from 'react';
import type { OwnerDashboardStats } from '../../types/directory';

const SERIES = [
  { key: 'views', label: 'Profile views', color: '#08795b' },
  { key: 'calls', label: 'Phone calls', color: '#c07820' },
  { key: 'whatsapp', label: 'WhatsApp', color: '#239b61' },
] as const;
function shortDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short' }).format(date);
}
export function OwnerEngagementChart({ stats }: { stats: OwnerDashboardStats }) {
  const data = stats.series;
  if (data.length === 0) return (
    <div className="min-h-56 flex flex-col items-center justify-center gap-2 text-center">
      <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center"><span className="text-lg font-bold">—</span></div>
      <p className="text-sm font-semibold text-on-surface">No engagement data yet</p>
      <p className="max-w-sm text-xs text-on-surface-variant">Profile activity will appear here after visitors view or interact with your public listing.</p>
    </div>
  );
  const width = 760, height = 250, left = 48, right = 18, top = 18, bottom = 36;
  const chartWidth = width - left - right, chartHeight = height - top - bottom;
  const maxValue = Math.max(10, ...data.flatMap((point) => SERIES.map((series) => Number(point[series.key] ?? 0))));
  const x = (index: number) => data.length === 1 ? left + chartWidth / 2 : left + (index / (data.length - 1)) * chartWidth;
  const y = (value: number) => top + chartHeight - (Math.max(0, value) / maxValue) * chartHeight;
  const pathFor = (key: typeof SERIES[number]['key']) => data.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(Number(point[key] ?? 0)).toFixed(1)}`).join(' ');
  const ticks = [0, 0.5, 1];
  const labels = Array.from(new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]));
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-surface-container-low/65 p-2 sm:p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-h-44" role="img" aria-label="Profile views, phone calls and WhatsApp engagement over time">
          <defs><linearGradient id="owner-views-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#08795b" stopOpacity="0.18" /><stop offset="100%" stopColor="#08795b" stopOpacity="0" /></linearGradient></defs>
          {ticks.map((tick) => {
            const lineY = top + chartHeight - tick * chartHeight;
            return <g key={tick}><line x1={left} x2={width - right} y1={lineY} y2={lineY} stroke="var(--hs-outline-variant)" strokeDasharray="4 5" /><text x={left - 10} y={lineY + 4} textAnchor="end" fontSize="11" fill="var(--hs-on-surface-variant)">{Math.round(maxValue * tick).toLocaleString('en-PK')}</text></g>;
          })}
          {labels.map((index) => <text key={index} x={x(index)} y={height - 8} textAnchor={index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle'} fontSize="11" fill="var(--hs-on-surface-variant)">{shortDate(data[index].stat_date)}</text>)}
          {data.length > 1 && <path d={`${pathFor('views')} L ${x(data.length - 1)} ${top + chartHeight} L ${x(0)} ${top + chartHeight} Z`} fill="url(#owner-views-fill)" />}
          {SERIES.map((series) => <g key={series.key}><path d={pathFor(series.key)} fill="none" stroke={series.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><circle cx={x(data.length - 1)} cy={y(Number(data[data.length - 1][series.key] ?? 0))} r="4.5" fill={series.color} stroke="var(--hs-surface)" strokeWidth="2" /></g>)}
        </svg>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {SERIES.map((series) => <div key={series.key} className="inline-flex items-center gap-2 text-xs text-on-surface-variant"><span className="w-5 h-1 rounded-full" style={{ backgroundColor: series.color }} /><span>{series.label}</span><strong className="text-on-surface tabular-nums">{stats.totals[series.key].toLocaleString('en-PK')}</strong></div>)}
      </div>
      <p className="text-[11px] text-on-surface-variant">Daily activity · selected reporting window · totals match the selected period</p>
    </div>
  );
}
