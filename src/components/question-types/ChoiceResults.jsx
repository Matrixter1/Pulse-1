export default function ChoiceResults({ allResults, verifiedResults, canSeeSplit }) {
  if (!allResults || !allResults.options || allResults.total === 0) {
    return <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 14 }}>No votes yet - be the first to vote.</div>
  }

  const verifiedMap = new Map((verifiedResults?.options || []).map((option) => [option.label, option]))
  const rows = allResults.options
    .slice()
    .sort((a, b) => b.pct - a.pct)
    .map((option, index) => {
      const verified = verifiedMap.get(option.label) || { pct: 0, count: 0 }
      return {
        ...option,
        verifiedPct: verified.pct || 0,
        verifiedCount: verified.count || 0,
        delta: (verified.pct || 0) - option.pct,
        rank: index + 1,
      }
    })
  const maxPct = 100

  return (
    <div style={{
      background: 'rgba(10,12,26,0.82)',
      border: '1px solid rgba(201,168,76,0.16)',
      borderRadius: 'var(--radius-lg)',
      padding: 28,
      display: 'grid',
      gap: 18,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'end' }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 5 }}>
            Signal split
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 520 }}>
            Each answer compares the full public vote with the reviewed identity-verified group in one view.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <LegendChip label={`All responses ${allResults.total}`} tone="gold" />
          {canSeeSplit ? (
            <LegendChip label={`Verified ${verifiedResults?.total || 0}`} tone="teal" />
          ) : (
            <LegendChip label="Reviewed comparison pending" tone="muted" />
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gap: 14 }}>
        {rows.map((row) => {
          const isWinner = row.label === allResults.winner
          const verifiedVisible = canSeeSplit && verifiedResults && verifiedResults.total > 0
          const deltaLabel = !verifiedVisible
            ? 'Comparison pending'
            : row.delta > 0
              ? `+${Math.round(row.delta)} pp`
              : row.delta < 0
                ? `${Math.round(row.delta)} verified`
                : 'Aligned'

          return (
            <div
              key={row.label}
              style={{
                background: isWinner ? 'rgba(201,168,76,0.06)' : 'rgba(255,255,255,0.02)',
                border: `1px solid ${isWinner ? 'rgba(201,168,76,0.22)' : 'rgba(255,255,255,0.06)'}`,
                borderRadius: 'var(--radius)',
                padding: '16px 18px',
                display: 'grid',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                  <span style={{ color: isWinner ? 'var(--gold)' : 'var(--text-dim)', fontSize: 12, fontWeight: 700 }}>
                    #{row.rank}
                  </span>
                  <span style={{ color: 'var(--text)', fontSize: 15, fontWeight: isWinner ? 700 : 600 }}>
                    {row.label}
                  </span>
                  {isWinner ? (
                    <span style={{ color: 'var(--gold)', fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700 }}>
                      Leading choice
                    </span>
                  ) : null}
                </div>
                <span style={{ color: verifiedVisible ? (row.delta === 0 ? 'var(--text-dim)' : 'var(--teal)') : 'var(--text-dim)', fontSize: 12, fontWeight: 600 }}>
                  {deltaLabel}
                </span>
              </div>

              <ComparisonBar
                label="Public"
                value={row.pct}
                max={maxPct}
                accent="var(--gold)"
                suffix={`${row.count} votes`}
              />
              <ComparisonBar
                label="Verified"
                value={verifiedVisible ? row.verifiedPct : 0}
                max={maxPct}
                accent="var(--teal)"
                suffix={verifiedVisible ? `${row.verifiedCount} verified` : 'Awaiting reviewed responses'}
                muted={!verifiedVisible}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ComparisonBar({ label, value, max, accent, suffix, muted }) {
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12 }}>
        <span style={{ color: muted ? 'var(--text-dim)' : accent, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {label}
        </span>
        <span style={{ color: muted ? 'var(--text-dim)' : 'var(--text-muted)' }}>
          {muted ? suffix : `${value}% / ${suffix}`}
        </span>
      </div>
      <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 999, overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width: `${Math.max(0, (value / max) * 100)}%`,
          background: muted ? 'rgba(255,255,255,0.12)' : accent,
          borderRadius: 999,
          transition: 'width 0.7s ease',
          boxShadow: muted ? 'none' : `0 0 10px ${accent}55`,
        }} />
      </div>
    </div>
  )
}

function LegendChip({ label, tone }) {
  const styles = {
    gold: {
      color: 'var(--gold)',
      border: 'rgba(201,168,76,0.2)',
      background: 'rgba(201,168,76,0.08)',
    },
    teal: {
      color: 'var(--teal)',
      border: 'rgba(76,201,168,0.2)',
      background: 'rgba(76,201,168,0.08)',
    },
    muted: {
      color: 'var(--text-dim)',
      border: 'rgba(255,255,255,0.08)',
      background: 'rgba(255,255,255,0.03)',
    },
  }

  return (
    <div style={{
      padding: '8px 12px',
      borderRadius: 999,
      border: `1px solid ${styles[tone].border}`,
      background: styles[tone].background,
      color: styles[tone].color,
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: '0.14em',
      textTransform: 'uppercase',
    }}>
      {label}
    </div>
  )
}
