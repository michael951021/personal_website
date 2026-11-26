'use client'

import { useState, type ReactNode } from 'react'
import nov7 from '@/content/writing/data/montezuma-nov7.json'
import nov21 from '@/content/writing/data/montezuma-nov21.json'
import { Figure, Legend, SERIES, Tip, Toggle, axisText, k, useWidth } from './chart-kit'
import { SpeculativeTable as Table } from './speculative-table'

const chartText = { ...axisText, fontSize: 12 }
const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`
const MUTED = '#9aa7b8'

type Line = { name: string; color: string; dash?: string; width?: number; step?: boolean; pts: number[][] }

/** Value of a (step or linear) series at x, or null outside its range. */
function at(l: Line, x: number): number | null {
  const p = l.pts
  if (!p.length || x < p[0][0] || x > p[p.length - 1][0] + 1e-9) return null
  let i = 0
  while (i + 1 < p.length && p[i + 1][0] <= x) i++
  return p[i][1]
}

function LineChart({ lines, xMax, yMax, yMin = 0, log = false, yFmt, xLabel, height = 230, marks, hoverFmt }: {
  lines: Line[]; xMax: number; yMax: number; yMin?: number; log?: boolean; yFmt: (v: number) => string; xLabel: string
  height?: number; marks?: ReactNode; hoverFmt?: (v: number) => string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hx, setHx] = useState<number | null>(null)
  const left = 48, right = 16, top = 10, h = height
  const x = (v: number) => left + v / xMax * (width - left - right)
  const ly = (v: number) => log ? Math.log10(Math.max(v, yMin)) : v
  const y = (v: number) => top + (1 - (ly(v) - ly(yMin)) / (ly(yMax) - ly(yMin))) * h
  const yt = log
    ? Array.from({ length: Math.round(Math.log10(yMax / yMin)) + 1 }, (_, i) => yMin * 10 ** i)
    : [0, .25, .5, .75, 1].map(f => yMin + f * (yMax - yMin))
  const xstep = xMax > 600 ? 200 : xMax > 250 ? 100 : 50
  const xt = Array.from({ length: Math.floor(xMax / xstep) + 1 }, (_, i) => i * xstep)
  const path = (l: Line) => l.pts.map((p, i) => {
    const X = x(p[0]), Y = y(p[1])
    if (i === 0) return `M${X},${Y}`
    return l.step === false ? `L${X},${Y}` : `H${X}V${Y}`
  }).join('')
  const fmt = hoverFmt ?? yFmt
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${width} ${h + 44}`} style={{ display: 'block', width: '100%' }} role="img" aria-label={lines.map(l => `${l.name}: ${fmt(l.pts[l.pts.length - 1]?.[1] ?? 0)} at ${l.pts[l.pts.length - 1]?.[0]}M frames`).join('; ')}
        onMouseMove={e => { const b = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = (e.clientX - b.left) / b.width * width; setHx(Math.max(0, Math.min(xMax, (px - left) / (width - left - right) * xMax))) }}
        onMouseLeave={() => setHx(null)}>
        {yt.map(v => <g key={v}><line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke="var(--color-border)" /><text x={left - 6} y={y(v) + 4} textAnchor="end" {...axisText}>{yFmt(v)}</text></g>)}
        {xt.map(v => <text key={v} x={x(v)} y={h + top + 18} textAnchor="middle" {...axisText}>{v}M</text>)}
        <text x={(width + left) / 2} y={h + top + 33} textAnchor="middle" {...axisText}>{xLabel}</text>
        {marks}
        {lines.map(l => <path key={l.name} d={path(l)} fill="none" stroke={l.color} strokeWidth={l.width ?? 2} strokeDasharray={l.dash} strokeLinejoin="round" />)}
        {hx !== null && <line x1={x(hx)} x2={x(hx)} y1={top} y2={top + h} stroke="var(--color-muted)" strokeDasharray="3 3" />}
      </svg>
      {hx !== null && <Tip x={x(hx)} y={top + 10} width={width}>
        <strong>{Math.round(hx)}M frames</strong>
        {lines.map(l => { const v = at(l, hx); return v === null ? null : <div key={l.name}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: l.color, marginRight: 6 }} />{l.name}: {fmt(v)}</div> })}
      </Tip>}
    </div>
  )
}

/* ------------------------------------------------------------------ Nov 7 */

type Fam = { id: string; label: string; group: string; runs: { seed: string; pts: number[][] }[] }
const fams = nov7.curves as Fam[]
const famColor: Record<string, string> = { gowu: SERIES[0], trapfix: SERIES[5], v1: SERIES[7], v2: SERIES[1], gwrw: SERIES[2] }

export function MzCurves() {
  const [view, setView] = useState<'all' | 'noreset'>('all')
  const [metric, setMetric] = useState<'score' | 'rooms'>('score')
  const shown = fams.filter(f => view === 'all' || f.group === 'noreset')
  const lines: Line[] = shown.flatMap(f => f.runs.map((r, i) => ({
    name: `${f.label} ${r.seed}`, color: famColor[f.id], dash: i % 2 ? '6 3' : undefined,
    pts: r.pts.map(p => [p[0], metric === 'score' ? p[1] : p[2]]),
  })))
  const paper = metric === 'score' && view === 'all' ? nov7.paper : []
  const yMax = metric === 'score' ? (view === 'all' ? 100000 : 3000) : (view === 'all' ? 80 : 8)
  const log = metric === 'score' && view === 'all'
  const [ref, width] = useWidth<HTMLDivElement>()
  return (
    <Figure caption={<>{metric === 'score'
      ? 'Best score found so far vs. game frames. For GoWU this is the best trajectory its search found (with emulator restores); for LR-GoWU and GWRW it is the best score of any real game played from reset. Diamonds: the GoWU paper (Fig. 6 / Table 2). The trap-fix curves stop at ~72k, where a treasure-room loop takes over (see text).'
      : 'Distinct rooms visited vs. game frames (all levels for GoWU; level 1 for the others).'} Dashed: second seed. Hover for values.</>} controls={<>
        <Toggle active={view === 'all'} onClick={() => setView('all')}>With GoWU</Toggle>
        <Toggle active={view === 'noreset'} onClick={() => setView('noreset')}>No restores only</Toggle>
        <span style={{ width: 8 }} />
        <Toggle active={metric === 'score'} onClick={() => setMetric('score')}>Best score</Toggle>
        <Toggle active={metric === 'rooms'} onClick={() => setMetric('rooms')}>Rooms</Toggle>
      </>}>
      <div ref={ref}>
        <LineChart lines={lines} xMax={400} yMax={yMax} yMin={log ? 10 : 0} log={log} yFmt={v => metric === 'score' ? k(v) : String(Math.round(v))} xLabel="game frames"
          marks={paper.length ? <PaperMarks pts={paper} width={width} yMax={yMax} /> : null} />
      </div>
      <Legend items={[...shown.map(f => ({ name: f.label, color: famColor[f.id] })), ...(paper.length ? [{ name: 'GoWU paper', color: 'var(--color-ink)' }] : [])]} />
    </Figure>
  )
}

function PaperMarks({ pts, width, yMax }: { pts: number[][]; width: number; yMax: number }) {
  const left = 48, right = 16, top = 10, h = 230
  const x = (v: number) => left + v / 400 * (width - left - right)
  const y = (v: number) => top + (1 - (Math.log10(v) - 1) / (Math.log10(yMax) - 1)) * h
  return <>{pts.map(p => <rect key={p[0]} x={x(p[0]) - 5} y={y(p[1]) - 5} width={10} height={10} transform={`rotate(45 ${x(p[0])} ${y(p[1])})`} fill="var(--color-ink)" stroke="var(--color-bg)" strokeWidth={2} />)}</>
}

export function MzReturns() {
  const runs = nov7.returns
  const lines: Line[] = runs.flatMap((r, i) => [
    { name: `share of frames returning (seed ${r.seed})`, color: SERIES[1], dash: i ? '6 3' : undefined, step: false, pts: r.pts.map(p => [p[0], p[2] as number]) },
    { name: `return success (seed ${r.seed})`, color: SERIES[0], dash: i ? '6 3' : undefined, step: false, pts: r.pts.map(p => [p[0], p[1] as number]) },
  ])
  return (
    <Figure caption="LR-GoWU v2: share of all game frames spent walking back with the return policy π_R (orange), and the share of returns that reach their target landmark, over the last ~20 log windows (blue). Dashed: seed 1. Hover for values.">
      <LineChart lines={lines} xMax={250} yMax={1} yFmt={v => pct(v)} xLabel="game frames" />
      <Legend items={[{ name: 'frames spent returning', color: SERIES[1] }, { name: 'returns that arrive', color: SERIES[0] }]} />
    </Figure>
  )
}

export function MzTests() {
  const rows = nov7.tests
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const left = width < 460 ? 150 : 190
  const x = (v: number) => left + v / 3000 * (width - left - 60)
  const color = (n: string) => n.startsWith('GWRW') ? SERIES[2] : n.includes('infinite') ? SERIES[3] : SERIES[1]
  return (
    <Figure caption="Frozen policy, no learning during the test, every game from reset (sticky actions 0.25, all lives). LR-GoWU: 32 games, 108k-frame cap. GWRW: 192 games. Bar: mean score. Hover for how many games reached 2,500.">
      <div ref={ref} style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${width} ${rows.length * 34 + 34}`} style={{ display: 'block', width: '100%' }} role="img" aria-label={rows.map(r => `${r.name} seed ${r.seed}: mean ${Math.round(r.mean)}`).join(', ')}>
          {[0, 500, 1000, 1500, 2000, 2500, 3000].map(v => <g key={v}><line x1={x(v)} x2={x(v)} y1={4} y2={rows.length * 34 + 8} stroke="var(--color-border)" strokeDasharray={v === 2500 ? '4 4' : undefined} /><text x={x(v)} y={rows.length * 34 + 24} textAnchor="middle" {...axisText}>{k(v)}</text></g>)}
          {rows.map((r, i) => { const y = 8 + i * 34; return (
            <g key={i} tabIndex={0} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
              <rect x={0} y={y - 4} width={width} height={32} fill="transparent" />
              <text x={0} y={y + 15} {...chartText}>{r.name} · {r.seed}</text>
              <rect x={left} y={y} width={Math.max(2, x(r.mean) - left)} height={22} rx={3} fill={color(r.name)} opacity={hover === null || hover === i ? 1 : .6} />
              <text x={x(r.mean) + 6} y={y + 15} {...chartText}>{Math.round(r.mean).toLocaleString('en-US')}</text>
            </g>) })}
        </svg>
        {hover !== null && (() => { const r = rows[hover]; return <Tip x={x(r.mean)} y={8 + hover * 34} width={width}>
          <strong>{r.name} · seed {r.seed}</strong><br />mean {Math.round(r.mean).toLocaleString('en-US')}<br />{r.at2500} of {r.n} games reached 2,500
        </Tip> })()}
      </div>
    </Figure>
  )
}

export function MzFidelity() {
  return <Table label="GoWU fidelity tests" headers={['Test', 'Change', 'Seeds 2 / 3', 'Kept']} rows={[
    ['baseline', 'held random action, 8 RND updates per 1k steps', '14,900 / 11,600 at 50M', '—'],
    ['D1', 'learned ensemble particle policy (paper v1 main setting)', '14,300 / 14,300 at 50M', 'no: same score, ~3× slower'],
    ['D2', '16 RND updates per 1k steps', '15,000 / 10,600 at 100M', 'no'],
    ['D3', 'rollback counted from the rollout start node', '10,300 / 8,400 at 50M', 'no'],
    ['D4', 'RND normaliser warm-up on random-agent frames', '10,600 / 4,700 at 50M', 'no'],
    ['v4-a', 'held random action with ε = 0.2 per step (paper v4)', '44,600 / 14,300 at 100M', 'yes'],
    ['v4-b', 'v4-a + 31 RND updates per 1k steps (paper v4 rate)', '3 of 4 seeds leave level 1, mean 29.0k at 100M', 'yes'],
  ]} />
}

/* ------------------------------------------------------------------ Nov 21 */

export function MzCrossing() {
  const rows = nov21.crossing
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const left = 44, right = 12, top = 8, h = 210, n = rows.length
  const x = (t: number) => left + t / (n - 1) * (width - left - right)
  const y = (v: number) => top + (1 - v / 80) * h
  const bw = (width - left - right) / (n - 1)
  const zone = (a: number, b: number, c: string, label: string) => <g><rect x={left} y={y(b)} width={width - left - right} height={y(a) - y(b)} fill={c} opacity={.12} /><text x={width - right - 4} y={y((a + b) / 2) + 4} textAnchor="end" {...axisText}>{label}</text></g>
  return (
    <Figure caption="One real crossing (GWRW baseline, a lucky explorer game). Player x in room 7 per decision (1 decision = 4 frames). Red columns: lasers on. It passes barrier 1 while it's off, stands still in the gap for a whole on-phase (pressing buttons that don't move it), then walks through barrier 2 in the next off window. Hover for the action.">
      <div ref={ref} style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${width} ${h + 40}`} style={{ display: 'block', width: '100%' }} role="img" aria-label="Room-7 crossing trace: through barrier 1 at decision 3-6, wait at x 20 for decisions 7-31, through barrier 2 at decisions 32-40">
          {rows.map(r => r.on && <rect key={r.t} x={x(r.t) - bw / 2} y={top} width={bw} height={h} fill="#e0625f" opacity={.16} />)}
          {zone(4, 17, '#e0625f', 'barrier 1')}{zone(18, 31, '#2fae94', 'safe gap')}{zone(32, 47, '#e0625f', 'barrier 2')}
          {[0, 20, 40, 60, 80].map(v => <g key={v}><line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke="var(--color-border)" /><text x={left - 6} y={y(v) + 4} textAnchor="end" {...axisText}>{v}</text></g>)}
          {[0, 10, 20, 30, 40, 50].map(t => <text key={t} x={x(t)} y={h + top + 16} textAnchor="middle" {...axisText}>{t}</text>)}
          <text x={(width + left) / 2} y={h + top + 30} textAnchor="middle" {...axisText}>decisions since entering room 7 · y: player x</text>
          <path d={rows.map((r, i) => `${i ? 'L' : 'M'}${x(r.t)},${y(r.x)}`).join('')} fill="none" stroke={SERIES[0]} strokeWidth={2} />
          {rows.map((r, i) => <circle key={r.t} cx={x(r.t)} cy={y(r.x)} r={hover === i ? 5 : 3} fill={SERIES[0]} stroke="var(--color-bg)" strokeWidth={1}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />)}
        </svg>
        {hover !== null && <Tip x={x(rows[hover].t)} y={y(rows[hover].x)} width={width}>
          <strong>decision {rows[hover].t}</strong><br />x {rows[hover].x} · lasers {rows[hover].on ? 'ON' : 'off'}<br />action {rows[hover].a}
        </Tip>}
      </div>
    </Figure>
  )
}

export function MzDeaths() {
  const [view, setView] = useState<'deaths' | 'reach'>('deaths')
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const bins = 20  // x 0-79 in 4-px bins
  const vals = view === 'deaths' ? nov21.deaths.slice(0, bins).map(v => v / nov21.n_deaths) : nov21.reach.slice(0, bins)
  const left = 44, right = 12, top = 8, h = 190
  const bw = (width - left - right) / bins
  const y = (v: number) => top + (1 - v) * h
  const shade = (a: number, b: number, c: string) => <rect x={left + a / 4 * bw} y={top} width={(b - a + 1) / 4 * bw} height={h} fill={c} opacity={.1} />
  return (
    <Figure caption={<>{view === 'deaths'
      ? `Where room-7 lives are lost, by player x (4-px bins), pooled over the ${nov21.n_deaths.toLocaleString('en-US')} room-7 deaths in the 8 GWRW-family runs that never learned the crossing.`
      : `Share of room-7 games whose furthest x reaches at least this far (same runs, ${nov21.n_games.toLocaleString('en-US')} games).`} Red: barriers. Green: safe gap. Hover a bar.</>} controls={<>
        <Toggle active={view === 'deaths'} onClick={() => setView('deaths')}>Where they die</Toggle>
        <Toggle active={view === 'reach'} onClick={() => setView('reach')}>How far they get</Toggle>
      </>}>
      <div ref={ref} style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${width} ${h + 40}`} style={{ display: 'block', width: '100%' }} role="img" aria-label={view === 'deaths' ? '90% of room-7 deaths are at x 8-11, the first laser barrier' : '33% of room-7 games get past x 16, 0.23% past the gate at x 48'}>
          {shade(4, 17, '#e0625f')}{shade(18, 31, '#2fae94')}{shade(32, 47, '#e0625f')}
          {[0, .25, .5, .75, 1].map(v => <g key={v}><line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke="var(--color-border)" /><text x={left - 6} y={y(v) + 4} textAnchor="end" {...axisText}>{pct(v)}</text></g>)}
          {[0, 16, 32, 48, 64, 80].map(v => <text key={v} x={left + v / 4 * bw} y={h + top + 16} textAnchor="middle" {...axisText}>{v}</text>)}
          <text x={(width + left) / 2} y={h + top + 30} textAnchor="middle" {...axisText}>player x in room 7</text>
          {vals.map((v, i) => <rect key={i} x={left + i * bw + 1} y={y(v)} width={bw - 2} height={Math.max(v > 0 ? 1 : 0, y(0) - y(v))} rx={2} fill={view === 'deaths' ? SERIES[6] : SERIES[0]} opacity={hover === null || hover === i ? 1 : .6}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />)}
        </svg>
        {hover !== null && <Tip x={left + hover * bw} y={y(vals[hover])} width={width}>
          <strong>x {hover * 4}–{hover * 4 + 3}</strong><br />{view === 'deaths' ? `${pct(vals[hover], 1)} of deaths (${nov21.deaths[hover].toLocaleString('en-US')})` : `${pct(vals[hover], 2)} of games get this far`}
        </Tip>}
      </div>
    </Figure>
  )
}

type Gate = { id: string; label: string; first: Record<string, number>; tot: Record<string, number>; pts: number[][] }
const gate = nov21.gate as Gate[]
const learned = ['hr_b', 'deepb_a', 'life_a']
const gateColor: Record<string, string> = { hr_b: SERIES[0], deepb_a: SERIES[2], life_a: SERIES[4], hr_a: SERIES[1], deepb_b: SERIES[3], life_b: SERIES[5], deepa_a: MUTED, deepa_b: MUTED, noext_a: SERIES[7], noext_b: SERIES[7], gwrw_a: '#6b7686', gwrw_b: '#6b7686' }

export function MzGateLearning() {
  const [metric, setMetric] = useState<'mu' | 'past'>('mu')
  const [set, setSet] = useState<'main' | 'all'>('main')
  const ids = set === 'main' ? ['hr_b', 'deepb_a', 'life_a', 'hr_a', 'deepb_b', 'life_b', 'deepa_a', 'gwrw_b'] : gate.map(g => g.id)
  const lines: Line[] = gate.filter(g => ids.includes(g.id)).map(g => ({
    name: g.label, color: gateColor[g.id], width: learned.includes(g.id) ? 2.5 : 1.5,
    dash: learned.includes(g.id) ? undefined : '5 3', step: false,
    pts: g.pts.map(p => [p[0], metric === 'mu' ? p[2] : p[1]]),
  }))
  return (
    <Figure caption={<>{metric === 'mu'
      ? 'Share of all training games where the route walker μ itself hands control to the explorer past the gate, per 10M frames. This is the "learned it" signal: μ can walk there from reset on its own.'
      : 'Share of room-7 games that get past the gate at all (any way, including explorer luck), per 10M frames.'} Solid: runs that learned the crossing. Dashed: runs that didn&apos;t. Hover for values.</>} controls={<>
        <Toggle active={metric === 'mu'} onClick={() => setMetric('mu')}>μ hands off past the gate</Toggle>
        <Toggle active={metric === 'past'} onClick={() => setMetric('past')}>Room-7 games past the gate</Toggle>
        <span style={{ width: 8 }} />
        <Toggle active={set === 'main'} onClick={() => setSet('main')}>Main runs</Toggle>
        <Toggle active={set === 'all'} onClick={() => setSet('all')}>All</Toggle>
      </>}>
      <LineChart lines={lines} xMax={1000} yMax={metric === 'mu' ? .4 : 1} yFmt={v => pct(v)} hoverFmt={v => pct(v, 1)} xLabel="game frames" height={240} />
      <Legend items={lines.map(l => ({ name: l.name, color: l.color }))} />
    </Figure>
  )
}

export function MzGateRuns() {
  const f = (g: Gate, key: string) => g.first[key] !== undefined ? `${Math.round(g.first[key])}M` : 'never'
  const cfg: Record<string, string> = {
    hr_b: 'first life lost (1,000-step cap)', deepb_a: 'first life lost', deepb_b: 'first life lost', life_a: 'any life lost, route included', life_b: 'any life lost, route included',
    hr_a: 'game over (8,000-step cap)', deepa_a: 'game over', deepa_b: 'game over', noext_a: 'game over, no game reward', noext_b: 'game over, no game reward', gwrw_a: 'game over (learned explorers)', gwrw_b: 'game over (learned explorers)',
  }
  return <Table label="When each run reached the gate milestones" headers={['Run', 'Explore ends at', 'First past gate', 'First room 13', 'μ first hands off past it', 'μ hand-offs past gate (total)']}
    rows={gate.map(g => [g.label, cfg[g.id], f(g, 'past'), f(g, 'room13'), f(g, 'mu_past'), g.tot.mu_past.toLocaleString('en-US')])} />
}

export function MzToyModel() {
  return <Table label="Toy model of the gate" headers={['Explorer', 'Reaches the gap', 'Through, from the entrance', 'Through, from the gap']} rows={[
    ['uniform random each step', '1.3%', '0.000%', '1.4%'],
    ['GWRW: hold 10, ε 0.2', '5.7%', '0.006%', '6.9%'],
    ['GoWU / LR-GoWU: hold 5–15, ε 0.2', '5.7%', '0.012%', '6.2%'],
    ['hold 5–15, ε 0.05', '7.9%', '0.022%', '8.3%'],
    ['Go-Explore: repeat 0.95', '8.3%', '0.021%', '8.3%'],
    ['hold until the screen changes, ε 0.05', '9.2%', '0.064%', '9.4%'],
  ]} />
}

export function MzFrozen() {
  const r = nov21.tests
  return <Table label="Frozen tests" headers={['Run', 'Trained frames', 'Room-7 tries past the gate', 'Mean score (192 games)', 'Max']}
    rows={r.map(t => [t.name, `${t.frames}M`, `${t.past} of ${t.r7} (${pct(t.past / t.r7, 1)})`, t.mean.toLocaleString('en-US'), t.max.toLocaleString('en-US')])} />
}
