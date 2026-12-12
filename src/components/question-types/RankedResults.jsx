const RANK_COLORS = ['#C9A84C', '#9B6FD8', '#4C8EC9', '#4CC9A8', '#7A7896']

export default function RankedResults({ allResults, verifiedResults, canSeeSplit }) {
  if (!allResults || !allResults.options || allResults.total === 0) {
    return <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 14 }}>No votes yet - be the first to rank.</div>
  }

  const verifiedMap = new Map((verifiedResults?.options || []).map((option, index) => [option.label, { ...option, rank: index + 1 }]))
  const rows = allResults.options.map((option, index) => {
    const verified = verifiedMap.get(option.label)
    return {
      ...option,
      publicRank: index + 1,
      verifiedRank: verified?.rank ?? null,
      verifiedScore: verified?.score ?? 0,
      shift: verified ? (index + 1) - verified.rank : null,
    }
  })
  const maxScore = 100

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
            Ranking shifts
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 560 }}>
            See how the public order compares with the reviewed identity-verified group without jumping between two separate lists.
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
        {rows.map((row, index) => {
          const verifiedVisible = canSeeSplit && verifiedResults && verifiedResults.total > 0 && row.verifiedRank
          const shiftLabel = !verifiedVisible
            ? 'Comparison pending'
            : row.shift > 0
              ? `Verified ranks this ${row.shift} higher`
              : row.shift < 0
                ? `Verified ranks this ${Math.abs(row.shift)} lower`
                : 'Same rank in both layers'

          return (
            <div
              key={row.label}
              style={{
                background: index === 0 ? 'rgba(201,168,76,0.06)' : 'rgba(255,255,255,0.02)',
                border: `1px solid ${index === 0 ? 'rgba(201,168,76,0.22)' : 'rgba(255,255,255,0.06)'}`,
                borderRadius: 'var(--radius)',
                padding: '16px 18px',
                display: 'grid',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
                  <span style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    border: `2px solid ${RANK_COLORS[index] || 'var(--text-dim)'}`,
                    color: RANK_COLORS[index] || 'var(--text-dim)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}>
                    {row.publicRank}
                  </span>
                  <span style={{ color: 'var(--text)', fontSize: 15, fontWeight: index === 0 ? 700 : 600 }}>
                    {row.label}
                  </span>
                </div>
                <span style={{ color: verifiedVisible ? 'var(--teal)' : 'var(--text-dim)', fontSize: 12, fontWeight: 600 }}>
                  {shiftLabel}
                </span>
              </div>

              <RankBar
                label={`All responses #${row.publicRank}`}
                value={row.score}
                max={maxScore}
                accent="var(--gold)"
                suffix={`avg #${row.avgRank.toFixed(1)}`}
              />
              <RankBar
                label={verifiedVisible ? `Verified #${row.verifiedRank}` : 'Verified'}
                value={verifiedVisible ? row.verifiedScore : 0}
                max={maxScore}
                accent="var(--teal)"
                suffix={verifiedVisible ? 'Verified layer' : 'Awaiting reviewed responses'}
                muted={!verifiedVisible}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function RankBar({ label, value, max, accent, suffix, muted }) {
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12 }}>
        <span style={{ color: muted ? 'var(--text-dim)' : accent, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {label}
        </span>
        <span style={{ color: muted ? 'var(--text-dim)' : 'var(--text-muted)' }}>
          {suffix}
        </span>
      </div>
      <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 999, overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width: `${Math.max(0, (value / max) * 100)}%`,
          background: muted ? 'rgba(255,255,255,0.12)' : accent,
          borderRadius: 999,
          transition: 'width 0.6s ease',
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
