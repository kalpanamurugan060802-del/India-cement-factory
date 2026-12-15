import React from 'react';

export function ProductionTrendChart({ data = [] }) {
  const maxVal = Math.max(6000, ...data.map((d) => Math.max(d.actual || 0, d.planned || 0)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(data.length, 1)}, minmax(0, 1fr))`,
          alignItems: 'end',
          gap: 10,
          height: 165,
          padding: '12px 8px 0',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        {data.map((item) => {
          const heightPct = maxVal > 0 ? Math.max(6, Math.round((item.actual / maxVal) * 100)) : 6;
          return (
            <div
              key={item.date}
              title={`${item.label}: ${item.actual.toLocaleString()} MT (Plan: ${item.planned.toLocaleString()} MT)`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                height: '100%',
                gap: 6,
              }}
            >
              <span style={{ fontSize: 10.5, fontWeight: 600, color: '#475569' }}>
                {item.actual > 0 ? `${(item.actual / 1000).toFixed(1)}K` : '0'}
              </span>
              <div
                style={{
                  width: '68%',
                  maxWidth: 32,
                  height: `${heightPct}%`,
                  borderRadius: '6px 6px 2px 2px',
                  background: 'linear-gradient(180deg, #2575ec 0%, #0f4ea8 100%)',
                  transition: 'height 0.3s ease',
                }}
              />
            </div>
          );
        })}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(data.length, 1)}, minmax(0, 1fr))`,
          gap: 10,
          textAlign: 'center',
          fontSize: 11,
          color: '#64748b',
        }}
      >
        {data.map((item) => (
          <span key={item.date}>{item.label}</span>
        ))}
      </div>
    </div>
  );
}

export function InventoryDonutChart({ overview = { rawMaterials: 0, finishedGoods: 0, others: 0 } }) {
  const total = (overview.rawMaterials || 0) + (overview.finishedGoods || 0) + (overview.others || 0);
  const safeTotal = total || 1;
  const rawPct = Math.round(((overview.rawMaterials || 0) / safeTotal) * 100);
  const fgPct = Math.round(((overview.finishedGoods || 0) / safeTotal) * 100);
  const otherPct = Math.max(0, 100 - rawPct - fgPct);

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const rawLen = (rawPct / 100) * circumference;
  const fgLen = (fgPct / 100) * circumference;
  const otherLen = (otherPct / 100) * circumference;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: 16, padding: '8px 0' }}>
      <div style={{ position: 'relative', width: 136, height: 136 }}>
        <svg width="136" height="136" viewBox="0 0 136 136">
          <circle cx="68" cy="68" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="18"
            strokeDasharray={`${rawLen} ${circumference}`}
            transform="rotate(-90 68 68)"
          />
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="none"
            stroke="#22c55e"
            strokeWidth="18"
            strokeDasharray={`${fgLen} ${circumference}`}
            strokeDashoffset={-rawLen}
            transform="rotate(-90 68 68)"
          />
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="18"
            strokeDasharray={`${otherLen} ${circumference}`}
            strokeDashoffset={-(rawLen + fgLen)}
            transform="rotate(-90 68 68)"
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>{fgPct}%</span>
          <span style={{ fontSize: 10.5, color: '#64748b' }}>Finished Goods</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#3b82f6' }} />
          <span style={{ color: '#475569', minWidth: 105 }}>Raw Materials</span>
          <strong>{rawPct}%</strong>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#22c55e' }} />
          <span style={{ color: '#475569', minWidth: 105 }}>Finished Goods</span>
          <strong>{fgPct}%</strong>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b' }} />
          <span style={{ color: '#475569', minWidth: 105 }}>Packing / Others</span>
          <strong>{otherPct}%</strong>
        </div>
      </div>
    </div>
  );
}
