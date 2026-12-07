import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { BY_NAME, CYCLE, isRover, usesFor } from './data/characters'
import { maxTeamsWithSalvage } from './lib/solver'
import { planRest, type Plan } from './lib/plan'
import { usePersistent } from './lib/storage'
import { Roster } from './components/Roster'
import { OwnTeams, type Slot } from './components/OwnTeams'
import { Results } from './components/Results'
import { ThemeSwitch, type Theme } from './components/ThemeSwitch'

// Only one Rover can be selected at a time.
const onlyOneRover = (names: string[]) => {
  let seen = false
  return names.filter((n) => (isRover(n) ? (seen ? false : (seen = true)) : true))
}

// Earlier versions saved a Light Mode on/off flag; keep that choice for returning visitors.
const legacyTheme = (): Theme => {
  try { return localStorage.getItem('wuwa-endstate-light') === 'true' ? 'light' : 'dark' } catch { return 'dark' }
}

export default function App() {
  const [rosterList, setRosterList] = usePersistent<string[]>('wuwa-endstate-roster', [], (r) =>
    onlyOneRover(Array.isArray(r) ? r.filter((n) => typeof n === 'string' && n in BY_NAME) : []),
  )
  const [theme, setTheme] = usePersistent<Theme>('wuwa-endstate-theme', legacyTheme(), (r) => (r === 'light' || r === 'flamingo' ? r : 'dark'))
  const [why, setWhy] = usePersistent<boolean>('wuwa-endstate-why', false, (r) => r === true)
  const [cycle, setCycle] = usePersistent<boolean>('wuwa-endstate-cycle-v2', false)
  const [agentPick, setAgentPick] = usePersistent<string>('wuwa-endstate-agent', '', (r) => (typeof r === 'string' && r in BY_NAME ? r : ''))
  const [manual, setManual] = usePersistent<Slot[][]>('wuwa-endstate-manual-v2', [], (r) =>
    Array.isArray(r) ? r.map((t) => (Array.isArray(t) ? t.slice(0, 3).map((n) => (typeof n === 'string' && n in BY_NAME ? n : null)) : [null, null, null])) : [],
  )
  const [built, setBuilt] = useState<{ plan: Plan; key: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (theme === 'dark') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = theme
  }, [theme])

  const roster = useMemo(() => new Set(rosterList), [rosterList])
  const agent = cycle && rosterList.includes(agentPick) ? agentPick : null
  const usesOf = (n: string) => usesFor(n, cycle, agent)

  // Drop own-team picks that are no longer in the roster.
  useEffect(() => {
    if (manual.some((t) => t.some((n) => n && !roster.has(n)))) setManual(manual.map((t) => t.map((n) => (n && roster.has(n) ? n : null))))
  }, [roster, manual, setManual])

  // Teams are only built when the button is pressed, so selecting Resonators stays fast.
  const inputKey = JSON.stringify([rosterList, manual, cycle, agent])
  const stale = !!built && built.key !== inputKey
  const build = () => {
    setBusy(true)
    setTimeout(() => {
      setBuilt({ plan: planRest(rosterList, manual, usesOf, { enhanced: cycle ? CYCLE.enhanced : [], agent }), key: inputKey })
      setBusy(false)
    }, 30)
  }

  const capacity = useMemo(() => {
    const caps: Record<string, number> = {}
    rosterList.forEach((n) => (caps[n] = usesFor(n, cycle, agent)))
    return maxTeamsWithSalvage(caps)
  }, [rosterList, cycle, agent])

  const toggle = (n: string) => {
    if (roster.has(n)) return setRosterList(rosterList.filter((x) => x !== n))
    setRosterList([...(isRover(n) ? rosterList.filter((x) => !isRover(x)) : rosterList), n])
  }
  const setMany = (names: string[], on: boolean) =>
    setRosterList(on ? [...new Set([...rosterList, ...names.filter((n) => !isRover(n))])] : rosterList.filter((n) => !names.includes(n)))

  return (
    <div className="shell">
      <div className="topbar">
        <ThemeSwitch value={theme} onChange={setTheme} />
      </div>
      <header className="hero">
        <div>
          <h1>Endstate Matrix Team Builder</h1>
          <label className="switch">
            <input type="checkbox" checked={cycle} onChange={(e) => setCycle(e.target.checked)} />
            <span>Include Cycle Bonuses <b className="cycle-tag">{CYCLE.name}, Patch {CYCLE.patch}</b></span>
          </label>
          {cycle && (
            <div className="cycle-box">
              <label className="agent-pick">
                <span>Emergency Agent <small>+1 use</small></span>
                <select value={agent ?? ''} onChange={(e) => setAgentPick(e.target.value)}>
                  <option value="">None selected</option>
                  {[...rosterList].sort().map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <p className="hint">Ends {CYCLE.ends}. The {CYCLE.enhanced.length} Resonators marked ★ are enhanced this patch and have combat buffs, so teams with them score slightly higher (this list is the newest one found, from patch 3.7, and may change for 3.8). Pick the one Resonator you made your Emergency Agent and they get one extra use. Scores are multiplied ×{CYCLE.roundMultipliers.join(', ×')} over the three rounds, and the Matrix Mimic and Cycle Medals add points on top; those do not change which teams are best.</p>
            </div>
          )}
        </div>
        <motion.div className="readout" key={capacity} initial={{ opacity: 0.4, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} aria-live="polite">
          <span className="readout-num">{capacity}</span>
          <span className="readout-label">{capacity === 1 ? 'Team' : 'Teams'} Your Roster Can Fill</span>
          <span className="readout-sub">{rosterList.length} Resonators Selected</span>
        </motion.div>
      </header>

      <section className="panel" aria-labelledby="s1">
        <h2 id="s1"><span className="step">1</span>Your Roster</h2>
        <Roster roster={roster} cycleBonus={cycle} agent={agent} onToggle={toggle} onSetMany={setMany} />
      </section>

      <section className="panel" aria-labelledby="s2">
        <h2 id="s2"><span className="step">2</span>Your Own Teams <small>Optional</small></h2>
        <OwnTeams roster={rosterList} teams={manual} usesOf={usesOf} onChange={setManual} />
      </section>

      <section className="panel" aria-labelledby="s3">
        <h2 id="s3"><span className="step">3</span>Build the Rest</h2>
        <div className="build-bar">
          <button className="btn" onClick={build} disabled={busy || rosterList.length < 3}>{busy ? 'Building…' : 'Build Teams'}</button>
          <label className="switch why-switch">
            <input type="checkbox" checked={why} onChange={(e) => setWhy(e.target.checked)} />
            <span>Show Team Reasoning</span>
          </label>
        </div>
        <Results plan={built?.plan ?? null} busy={busy} stale={stale} showWhy={why} roster={rosterList} />
      </section>

      <footer className="foot">Unofficial fan tool, not affiliated with Kuro Games. Ratings and synergies are rough estimates.</footer>
    </div>
  )
}
