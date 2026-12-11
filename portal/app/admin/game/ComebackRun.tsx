'use client'

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Game, LEVEL_NAMES, SPACES, UNLOCKS, healthOf, scoreOf, utilOf, type Mode, type Player } from '@/lib/game/engine'
import type { Board3D } from './Board3D'

const ICON: Record<string, string> = { 'Not mine': 'M', 'Wrong balance': '$', 'Older than 7 years': '7+', Duplicate: '2x', 'Paid but shown unpaid': 'Pd', "It's accurate": 'OK' }

export function ComebackRun({ bookUrl, startUrl }: { bookUrl: string; startUrl: string }) {
  const [game, setGame] = useState(() => new Game('rookie'))
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const host = useRef<HTMLDivElement>(null)
  const board = useRef<Board3D | null>(null)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [rolled, setRolled] = useState<number | null>(null)

  // Build the 3D board once per game.
  useEffect(() => {
    let live = true
    let b: Board3D | null = null
    ;(async () => {
      try {
        await document.fonts.ready
        const { Board3D } = await import('./Board3D')
        if (!live || !host.current) return
        b = new Board3D(host.current, SPACES, game.all.map((p) => p.id))
        b.setLevel(game.level)
        board.current = b
        setReady(true)
      } catch { setFailed(true) }
    })()
    return () => { live = false; b?.dispose(); board.current = null; setReady(false) }
  }, [game])

  // Bots move on the board, then play hands back to the game.
  useEffect(() => {
    game.onBots = async (moves) => {
      setBusy(true); redraw()
      for (const m of moves) if (m.path.length) await board.current?.hop(m.id, m.path, 90)
      setBusy(false)
      const next = game.afterBots; game.afterBots = null
      next?.(); redraw()
    }
  }, [game])

  useEffect(() => { board.current?.setLevel(game.level) })

  const roll = useCallback(async () => {
    if (busy) return
    setBusy(true)
    const r = game.roll(); redraw()
    await board.current?.roll(r.a, r.b)
    setRolled(r.a + r.b)
    await board.current?.hop('me', r.path)
    setBusy(false)
    game.afterMove(r.passedKickoff); redraw()
  }, [busy, game])

  const choose = (run: () => void) => { if (busy) return; run(); redraw() }
  const restart = (m: Mode) => { setRolled(null); setCopied(false); setGame(new Game(m)) }

  const me = game.me, q = game.level, ev = game.event
  const score = scoreOf(me), delta = score - me.start, util = utilOf(me), health = healthOf(me)
  const showRoll = !game.over && !game.unlock && !busy && ev?.tag === 'Your move'

  return (
    <div className="crun">
      <header className="crun-head">
        <div className="crun-brand"><span className="crun-fq">Fourth Quarter</span><span className="crun-presents">presents</span></div>
        <h1 className="crun-title">The Comeback Run</h1>
        <p className="crun-tag">Repair · Build · Learn · Comeback <span className="crun-pill">Admin preview</span></p>
      </header>

      <section className="crun-hud" aria-label="Your stats">
        <Stat label="Simulated score" value={String(score)} note={`${delta >= 0 ? '▲ +' : '▼ '}${delta} this game`} tone={delta >= 0 ? 'up' : 'down'} />
        {q >= 2 ? <Stat label="Utilization" value={`${util}%`} note={`$${me.bal} of $${me.lim}`} tone={util > 30 ? 'down' : 'up'} /> : <Stat label="Utilization" value="Q2" note="Unlocks next quarter" locked />}
        <Stat label="Cash" value={`$${me.cash.toLocaleString()}`} note={`${me.acc.length} account${me.acc.length > 1 ? 's' : ''}`} />
        {q >= 2 ? <Stat label="Report health" value={health.label} meter={health.pct} /> : <Stat label="Report health" value="Q2" note="Unlocks next quarter" locked />}
        <div className="crun-q"><span>Quarter</span><strong>{q} of 4</strong><em>{LEVEL_NAMES[q]}</em></div>
      </section>

      <div className="crun-stage">
        <div className="crun-canvas" ref={host} aria-label="3D game board. Drag to look around.">
          {!ready && !failed && <div className="crun-loading">Building the stadium…</div>}
          {failed && <div className="crun-loading">This device couldn&apos;t start 3D graphics. Try another browser.</div>}
          {rolled !== null && !busy && <div className="crun-rolled" key={`${me.pos}-${rolled}`}>You rolled a {rolled}!</div>}
          <div className="crun-steps">{[1, 2, 3, 4].map((n) => <span key={n} className={n < q ? 'done' : n === q ? 'now' : ''}>Q{n}</span>)}</div>
        </div>

        <aside className="crun-side">
          <section className="crun-rivals" aria-label="Rivals">
            <h2 className="crun-label">The rivals <small>(AI bots)</small></h2>
            <div className="crun-rv-row">{game.bots.map((b) => <Rival key={b.id} p={b} beat={game.over ? scoreOf(me) > scoreOf(b) : undefined} />)}</div>
          </section>

          {game.over ? (
            <Final game={game} bookUrl={bookUrl} startUrl={startUrl} copied={copied} onCopy={async () => {
              const text = `I finished The Comeback Run at ${score} (${delta >= 0 ? '+' : ''}${delta}). Can you beat my comeback?`
              try { await navigator.clipboard.writeText(text); setCopied(true) } catch { setCopied(false) }
            }} onRestart={restart} />
          ) : ev ? (
            <section className="crun-event" aria-live="polite">
              <span className="crun-chip">{ev.tag}</span>
              {ev.line ? (
                <>
                  <div className="crun-landed"><strong>You landed on Error Found</strong><span>Review the item and pick the best dispute reason.</span></div>
                  <div className="crun-item"><span className="crun-label">Credit report item (review)</span><p>{ev.line.line}</p></div>
                  <h2>{ev.title}</h2>
                  {ev.coach && <p className="crun-coach"><b>Coach:</b> {ev.coach}</p>}
                  {ev.timer && <p className="crun-chip crun-chip-red">10 second clock</p>}
                  <div className="crun-reasons">{ev.options.map((o) => (
                    <button key={o.label} className="crun-reason" onClick={() => choose(o.run)} disabled={busy}><span aria-hidden="true">{ICON[o.label] ?? '?'}</span>{o.label}</button>
                  ))}</div>
                  <p className="crun-rule"><b>FCRA rule:</b> you have the right to dispute inaccurate or incomplete information. Accurate, current items cannot be removed.</p>
                </>
              ) : (
                <>
                  <h2>{ev.title}</h2>
                  {ev.coach && <p className="crun-coach"><b>Coach:</b> {ev.coach}</p>}
                  <p>{ev.text}</p>
                  {ev.talk && <div className="crun-talk"><b>Real talk</b><p>{ev.talk}</p></div>}
                  {ev.cta && <a className="crun-btn crun-btn-ghost" href={bookUrl} target="_blank" rel="noopener">Talk to a real coach</a>}
                  <div className="crun-btns">{ev.options.map((o) => (
                    <button key={o.label} className={`crun-btn ${o.main ? 'crun-btn-gold' : 'crun-btn-blue'}`} onClick={() => choose(o.run)} disabled={busy}>
                      {o.label}{o.sub && <small>{o.sub}</small>}
                    </button>
                  ))}</div>
                </>
              )}
              {showRoll && <button className="crun-btn crun-btn-gold crun-roll" onClick={roll}>Roll dice</button>}
            </section>
          ) : (
            <section className="crun-event"><p className="crun-muted">{busy ? 'Moving…' : 'Rivals are taking their turns…'}</p></section>
          )}

          <section className="crun-log">
            <label className="crun-hints"><input type="checkbox" checked={game.hints} onChange={(e) => { game.hints = e.target.checked; redraw() }} /> Coach hints</label>
            <ol>{game.log.map((l, i) => <li key={i}>{l}</li>)}</ol>
          </section>
        </aside>
      </div>

      <p className="crun-fine">Scores, accounts and report items in this game are simulated for education and entertainment only. No score increase is promised or guaranteed. Accurate, current information can&apos;t be removed from a credit report.</p>

      {game.unlock && (
        <div className="crun-unlock" role="dialog" aria-modal="true" aria-label={`Quarter ${game.unlock}`}>
          <div className="crun-unlock-box">
            <div className="crun-unlock-q">Q{game.unlock}</div>
            <h2>{LEVEL_NAMES[game.unlock]} level{game.unlock > 1 ? ' unlocked' : ''}</h2>
            <ul>{UNLOCKS[game.unlock].map((x) => <li key={x}>{x}</li>)}</ul>
            <button className="crun-btn crun-btn-gold" autoFocus onClick={() => {
              const next = game.pendingAfterUnlock; game.pendingAfterUnlock = null
              game.dismissUnlock(next ?? undefined); redraw()
            }}>{game.unlock === 1 ? 'Kick off' : 'Keep playing'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, note, tone, meter, locked }: { label: string; value: string; note?: string; tone?: 'up' | 'down'; meter?: number; locked?: boolean }) {
  return (
    <div className={`crun-stat${locked ? ' locked' : ''}`}>
      <span className="crun-stat-l">{label}</span>
      <strong>{value}</strong>
      {meter !== undefined ? <span className="crun-meter"><span style={{ width: `${meter}%` }} /></span> : note && <span className={`crun-stat-n ${tone ?? ''}`}>{note}</span>}
    </div>
  )
}

function Rival({ p, beat }: { p: Player; beat?: boolean }) {
  const s = scoreOf(p), d = s - p.start
  return (
    <div className="crun-rv" style={{ ['--c' as string]: p.color }}>
      <span className="crun-rv-dot" aria-hidden="true" />
      <div><strong>{p.name}</strong><small>{p.habit}</small></div>
      <b>{s} <i className={d >= 0 ? 'up' : 'down'}>{d >= 0 ? '▲' : '▼'}</i></b>
      {beat !== undefined && <em className={beat ? 'up' : 'down'}>{beat ? '✓ Beat' : 'Ahead of you'}</em>}
    </div>
  )
}

function Final({ game, bookUrl, startUrl, copied, onCopy, onRestart }: { game: Game; bookUrl: string; startUrl: string; copied: boolean; onCopy: () => void; onRestart: (m: Mode) => void }) {
  const me = game.me, sc = scoreOf(me), d = sc - me.start
  const beaten = game.bots.filter((b) => sc > scoreOf(b)).length
  const habits = [me.late === 2, utilOf(me) <= 30, me.acc.length >= 3, me.coll <= 1].filter(Boolean).length
  return (
    <section className="crun-event crun-final" aria-live="polite">
      <span className="crun-chip">Final report card</span>
      <h2 className="crun-final-h">{beaten === 3 ? 'Biggest comeback' : `You beat ${beaten} of 3 rivals`}</h2>
      <div className="crun-scores"><div><small>Start of game</small><strong>{me.start}</strong></div><span className="crun-delta">{d >= 0 ? '+' : ''}{d}</span><div className="gold"><small>End of Q4</small><strong>{sc}</strong></div></div>
      <div className="crun-tiles">
        <div><small>Habits mastered</small><strong>{habits}/4</strong></div>
        <div><small>Errors fixed</small><strong>{game.fixed}</strong></div>
        <div><small>Utilization</small><strong>{me.startUtil}% → {utilOf(me)}%</strong></div>
      </div>
      <p className="crun-pitch">Real reports have errors too. Want us to look at yours?</p>
      <div className="crun-btns">
        <a className="crun-btn crun-btn-gold" href={bookUrl} target="_blank" rel="noopener">Book a free consultation</a>
        <a className="crun-btn crun-btn-blue" href={startUrl}>Start my onboarding</a>
        <button className="crun-btn crun-btn-ghost" onClick={onCopy}>{copied ? 'Copied' : 'Beat my comeback (copy)'}</button>
      </div>
      <p className="crun-label">Replay modes unlocked</p>
      <div className="crun-btns crun-modes">
        <button className="crun-btn crun-btn-ghost" onClick={() => onRestart('rookie')}>Rookie</button>
        <button className="crun-btn crun-btn-ghost" onClick={() => onRestart('pro')}>Pro Mode<small>Lower start, more errors</small></button>
        <button className="crun-btn crun-btn-ghost" onClick={() => onRestart('hof')}>Hall of Fame<small>Timed disputes, no hints</small></button>
      </div>
    </section>
  )
}
