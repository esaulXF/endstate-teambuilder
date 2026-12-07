import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { RESONATORS, ENHANCED, CATEGORY_LABEL, isRover, usesFor, type Category, type Element, type Role, type Resonator } from '../data/characters'
import { ELEMENT_COLOR, Medal, Stars } from './Medal'
import { usePersistent } from '../lib/storage'

const SORTS = {
  nameUp: ['Name A–Z', (a: Resonator, b: Resonator) => a.name.localeCompare(b.name)],
  nameDown: ['Name Z–A', (a: Resonator, b: Resonator) => b.name.localeCompare(a.name)],
  newest: ['Release: Newest First', (a: Resonator, b: Resonator) => parseFloat(b.version) - parseFloat(a.version) || a.name.localeCompare(b.name)],
  oldest: ['Release: Oldest First', (a: Resonator, b: Resonator) => parseFloat(a.version) - parseFloat(b.version) || a.name.localeCompare(b.name)],
} as const
type SortKey = keyof typeof SORTS

const CATEGORIES: Category[] = ['premium', 'standard', 'fourstar']
const ELEMENTS: Element[] = ['Fusion', 'Glacio', 'Aero', 'Electro', 'Spectro', 'Havoc']
const ROLES: Role[] = ['Main DPS', 'Sub-DPS', 'Support']

// Quick-add targets. Rovers are excluded: only one Rover can be selected at a time.
const QUICK_ADD: Partial<Record<Category, { label: string; names: string[] }>> = {
  standard: { label: 'Add Standard Characters', names: RESONATORS.filter((c) => c.category === 'standard' && !isRover(c.name)).map((c) => c.name) },
  fourstar: { label: 'Add 4-Star Characters', names: RESONATORS.filter((c) => c.category === 'fourstar').map((c) => c.name) },
}

interface Props {
  roster: Set<string>
  cycleBonus: boolean
  agent: string | null
  onToggle: (name: string) => void
  onSetMany: (names: string[], on: boolean) => void
}

export function Roster({ roster, cycleBonus, agent, onToggle, onSetMany }: Props) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortKey>('nameUp')
  const [el, setEl] = useState<Element | null>(null)
  const [role, setRole] = useState<Role | null>(null)
  // Sections the player has folded away: 'premium', 'standard', 'fourstar', 'rover'.
  const [closed, setClosed] = usePersistent<string[]>('wuwa-endstate-closed', [], (r) => (Array.isArray(r) ? r.filter((x) => typeof x === 'string') : []))
  const flip = (id: string) => setClosed(closed.includes(id) ? closed.filter((x) => x !== id) : [...closed, id])

  const shown = useMemo(
    () => RESONATORS.filter((c) => (!el || c.element === el) && (!role || c.role === role) && c.name.toLowerCase().includes(q.trim().toLowerCase())).sort(SORTS[sort][1]),
    [q, sort, el, role],
  )

  // A plain function (not a component) so tiles keep their identity and focus between renders.
  const tile = (c: Resonator) => {
    const on = roster.has(c.name)
    const uses = usesFor(c.name, cycleBonus, agent)
    const cyc = cycleBonus && agent === c.name
    const enh = cycleBonus && ENHANCED.has(c.name)
    return (
      <motion.button
        key={c.name}
        layout="position"
        whileTap={{ scale: 0.97 }}
        className={`tile rar${c.rarity}`}
        aria-pressed={on}
        style={{ ['--el' as string]: ELEMENT_COLOR[c.element] }}
        onClick={() => onToggle(c.name)}
      >
        <Medal c={c} />
        <span className="tile-text">
          <span className="tile-name">{c.name}{uses >= 2 && <b className={`x2${cyc ? ' cyc' : ''}`} title={cyc ? 'Extra use from being the Emergency Agent' : 'Can be used in two teams'}>×{uses}</b>}{enh && <b className="enh" title="Enhanced in the current cycle">★</b>}</span>
          <span className="tile-meta"><Stars rarity={c.rarity} /> {c.element}, {c.role}</span>
          <span className="tile-meta">v{c.version}</span>
        </span>
        <span className="tick" aria-hidden="true">✓</span>
      </motion.button>
    )
  }

  return (
    <div>
      <div className="toolbar">
        <input type="search" className="field grow" placeholder="Search Resonators" aria-label="Search Resonators" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="inline">
          Sort
          <select className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="toolbar" role="group" aria-label="Filter by element">
        {ELEMENTS.map((x) => (
          <button key={x} className="chip" aria-pressed={el === x} style={{ ['--el' as string]: ELEMENT_COLOR[x] }} onClick={() => setEl(el === x ? null : x)}>
            <i className="dot" />{x}
          </button>
        ))}
      </div>
      <div className="toolbar" role="group" aria-label="Filter by role">
        {ROLES.map((x) => (
          <button key={x} className="chip" aria-pressed={role === x} onClick={() => setRole(role === x ? null : x)}>{x}</button>
        ))}
        <span className="spacer" />
        <button className="btn" onClick={() => onSetMany(shown.map((c) => c.name), true)}>Select Shown</button>
        <button className="btn" onClick={() => onSetMany(shown.map((c) => c.name), false)}>Clear Shown</button>
      </div>

      {CATEGORIES.map((cat) => {
        const inCat = shown.filter((c) => c.category === cat)
        if (!inCat.length) return null
        const main = inCat.filter((c) => !isRover(c.name))
        const rovers = inCat.filter((c) => isRover(c.name))
        const quick = QUICK_ADD[cat]
        return (
          <div key={cat} className="group">
            <div className="divider">
              <button className="fold" aria-expanded={!closed.includes(cat)} aria-controls={`sec-${cat}`} onClick={() => flip(cat)}>
                <span className="chev" aria-hidden="true" />
                <h3>{CATEGORY_LABEL[cat]}</h3>
              </button>
              {quick && <button className="btn small" onClick={() => onSetMany(quick.names, true)}>{quick.label}</button>}
              <span className="rule" />
              <small>{main.filter((c) => roster.has(c.name)).length}/{main.length}</small>
            </div>
            {!closed.includes(cat) && (
              <div id={`sec-${cat}`}>
                {main.length > 0 && <div className="roster-grid">{main.map(tile)}</div>}
                {rovers.length > 0 && (
                  <>
                    <h4 className="subdivider">
                      <button className="fold" aria-expanded={!closed.includes('rover')} aria-controls="sec-rover" onClick={() => flip('rover')}>
                        <span className="chev" aria-hidden="true" />Select Your Rover
                      </button>
                    </h4>
                    {!closed.includes('rover') && <div id="sec-rover" className="roster-grid">{rovers.map(tile)}</div>}
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
      {shown.length === 0 && <p className="empty">No Resonators match these filters. Clear a filter or change the search.</p>}
    </div>
  )
}
