// A fixed jump-to-level bar — without it, getting from level 1 to
// level 2 (or back) means scrolling through everything in between
// every single time you revisit. Only shows levels that are actually
// unlocked for this viewer; hides itself entirely until there are at
// least two of them to jump between.
const LEVEL_LABELS = {
  1: 'level one · an image that talks',
  2: 'level two · get to know each other better',
  3: 'level three · our personal story',
}

export default function QuickNav({ levels, activeLevel, onJump }) {
  if (levels.length < 2) return null

  return (
    <nav className="quick-nav" aria-label="jump to a level">
      {levels.map((n) => (
        <button
          type="button"
          key={n}
          className={activeLevel === n ? 'quick-nav-btn active' : 'quick-nav-btn'}
          onClick={() => onJump(n)}
          title={LEVEL_LABELS[n]}
          aria-current={activeLevel === n ? 'true' : undefined}
        >
          {n}
        </button>
      ))}
    </nav>
  )
}
