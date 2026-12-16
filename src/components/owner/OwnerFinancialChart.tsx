import React from 'react';
import type { OwnerBusinessSummary } from '../../lib/ownerBusinessManagement';

function money(value: number) {
  return 'Rs. ' + Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 });
}
function shortDate(value: string) {
  const date = new Date(value.slice(0, 10) + 'T00:00:00+05:00');
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short', timeZone: 'Asia/Karachi' }).format(date);
}
export function OwnerFinancialChart({ summary }: { summary: OwnerBusinessSummary }) {
  const rows = summary.series;
  if (!rows.length) return <div className="rounded-xl bg-surface-container-low p-6 text-center text-sm text-on-surface-variant">No financial activity is recorded in this period yet.</div>;
  const max = Math.max(1, ...rows.flatMap((row) => [Number(row.sales_amount || 0), Number(row.expenses_amount || 0)]));
  const left = 12, right = 748, top = 18, bottom = 178;
  const x = (index: number) => rows.length === 1 ? (left + right) / 2 : left + index * (right - left) / (rows.length - 1);
  const y = (value: number) => bottom - (Math.max(0, value) / max) * (bottom - top);
  const sales = rows.map((row, index) => x(index) + ',' + y(Number(row.sales_amount || 0))).join(' ');
  const expenses = rows.map((row, index) => x(index) + ',' + y(Number(row.expenses_amount || 0))).join(' ');
  const tick = max / 4;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-4 text-xs">
      <span className="inline-flex items-center gap-2 font-semibold text-on-surface"><i className="w-3 h-3 rounded-full bg-primary" /> Collected sales</span>
      <span className="inline-flex items-center gap-2 font-semibold text-on-surface"><i className="w-3 h-3 rounded-full bg-rose-500" /> Expenses</span>
      <span className="ms-auto text-[11px] text-on-surface-variant">PKR · Pakistan time</span>
    </div>
    <div className="w-full overflow-hidden">
      <svg viewBox="0 0 760 220" role="img" aria-label="Daily collected sales and expenses line chart" className="w-full h-auto min-w-0">
        {[0,1,2,3,4].map((step) => {
          const value = max - tick * step;
          const gy = top + (bottom - top) * step / 4;
          return <g key={step}>
            <line x1={left} x2={right} y1={gy} y2={gy} className="stroke-outline-variant/50" strokeDasharray="4 5" />
            <text x="8" y={gy - 5} textAnchor="start" className="fill-on-surface-variant" fontSize="9">{Math.round(value).toLocaleString('en-PK')}</text>
          </g>;
        })}
        <polyline points={sales} fill="none" className="stroke-primary" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={expenses} fill="none" className="stroke-rose-500" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="7 4" />
        {rows.map((row, index) => <g key={row.date}>
          <circle cx={x(index)} cy={y(Number(row.sales_amount || 0))} r="3.5" className="fill-primary stroke-surface-container-lowest" strokeWidth="1.5" />
          <circle cx={x(index)} cy={y(Number(row.expenses_amount || 0))} r="3" className="fill-rose-500 stroke-surface-container-lowest" strokeWidth="1.5" />
        </g>)}
        <text x={left} y="204" className="fill-on-surface-variant" fontSize="10" textAnchor="start">{shortDate(rows[0].date)}</text>
        <text x={right} y="204" className="fill-on-surface-variant" fontSize="10" textAnchor="end">{shortDate(rows[rows.length - 1].date)}</text>
      </svg>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      <div className="rounded-xl bg-surface-container-low p-3"><p className="text-[10px] text-on-surface-variant">Collected sales</p><p className="mt-1 text-sm font-extrabold tabular-nums text-on-surface">{money(summary.sales_amount)}</p></div>
      <div className="rounded-xl bg-surface-container-low p-3"><p className="text-[10px] text-on-surface-variant">Expenses</p><p className="mt-1 text-sm font-extrabold tabular-nums text-on-surface">{money(summary.expenses_amount)}</p></div>
      <div className="rounded-xl bg-surface-container-low p-3 col-span-2 sm:col-span-1"><p className="text-[10px] text-on-surface-variant">Open cash due · separate</p><p className="mt-1 text-sm font-extrabold tabular-nums text-on-surface">{money(summary.cash_due_amount)}</p></div>
    </div>
  </div>;
}
