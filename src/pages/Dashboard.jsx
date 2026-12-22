import { useMemo } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ShieldAlert,
  Target,
  TrendingDown,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { StatCard } from '../components/StatCard'

const CATEGORY_ORDER = [
  { key: 'Concept Gap', label: 'Concept', color: '#6366f1' }, // indigo-500
  { key: 'Calculation Error', label: 'Calculation', color: '#f43f5e' }, // rose-500
  { key: 'Reading Error', label: 'Reading', color: '#f59e0b' }, // amber-500
  { key: 'Panic / Time Pressure', label: 'Panic', color: '#10b981' }, // emerald-500
]

const SUBJECT_ORDER = [
  { key: 'Physics', color: '#6366f1' },
  { key: 'Chemistry', color: '#10b981' },
  { key: 'Maths', color: '#f43f5e' },
]

function normalizeSubject(subject) {
  if (!subject) return 'Physics'
  if (subject === 'Mathematics') return 'Maths'
  return subject
}

function normalizeCategory(category) {
  if (!category) return 'Concept Gap'
  if (category === 'Concept Gap' || category === 'Formula Confusion') return 'Concept Gap'
  if (category === 'Calculation Error' || category === 'Sign / Unit Slip') return 'Calculation Error'
  if (category === 'Reading Error' || category === 'Misread Question') return 'Reading Error'
  if (
    category === 'Panic / Time Pressure' ||
    category === 'Time Pressure Rush' ||
    category === 'Guessing Trap'
  ) {
    return 'Panic / Time Pressure'
  }
  return 'Concept Gap'
}

function getTagLabel(mistake) {
  const raw = (mistake.sub_tag || mistake.subTag || '').trim()
  if (raw) return raw
  return mistake.category || 'Careless Slip'
}

export function Dashboard({ mistakes = [], onNavigate }) {
  const stats = useMemo(() => {
    const totalMistakes = mistakes.length

    // 5 marks lost per non-Concept mistake (-4 missed + -1 negative)
    const sillyMistakes = mistakes.filter(
      (m) => normalizeCategory(m.category) !== 'Concept Gap'
    )
    const sillyMarksLost = sillyMistakes.length * 5

    // Mistakes by subject
    const subjectCounts = { Physics: 0, Chemistry: 0, Maths: 0 }
    mistakes.forEach((m) => {
      const subj = normalizeSubject(m.subject)
      subjectCounts[subj] = (subjectCounts[subj] || 0) + 1
    })

    const subjectData = SUBJECT_ORDER.map((s) => ({
      name: s.key,
      count: subjectCounts[s.key] || 0,
      color: s.color,
    }))

    const sortedSubjects = [...subjectData].sort((a, b) => b.count - a.count)
    const topWeakSubject =
      totalMistakes > 0 && sortedSubjects[0]?.count > 0 ? sortedSubjects[0] : null

    // Mistakes by normalized category
    const categoryCounts = {
      'Concept Gap': 0,
      'Calculation Error': 0,
      'Reading Error': 0,
      'Panic / Time Pressure': 0,
    }
    mistakes.forEach((m) => {
      const cat = normalizeCategory(m.category)
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1
    })

    const categoryData = CATEGORY_ORDER.map((c) => ({
      key: c.key,
      name: c.label,
      value: categoryCounts[c.key] || 0,
      color: c.color,
    }))

    // Top 3 most frequent sub_tags for the Pre-Test Red Alert checklist
    const tagMap = new Map()
    mistakes.forEach((m) => {
      const tag = getTagLabel(m)
      const prev = tagMap.get(tag) || {
        tag,
        count: 0,
        subject: normalizeSubject(m.subject),
        tip: (m.fix_tip || m.fixNote || '').trim(),
      }
      prev.count += 1
      if (!prev.tip && (m.fix_tip || m.fixNote)) {
        prev.tip = (m.fix_tip || m.fixNote).trim()
      }
      tagMap.set(tag, prev)
    })

    const topTags = Array.from(tagMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)

    return {
      totalMistakes,
      sillyCount: sillyMistakes.length,
      sillyMarksLost,
      subjectData,
      topWeakSubject,
      categoryData,
      topTags,
    }
  }, [mistakes])

  const defaultChecklist = [
    {
      tag: 'Read the final line twice',
      count: 0,
      tip: 'Underline units, sign requirements, and keywords like NOT / INCORRECT before solving.',
    },
    {
      tag: 'Check signs & units',
      count: 0,
      tip: 'Do a 5-second polarity and SI-unit check before bubbling your answer.',
    },
    {
      tag: 'Skip panic traps early',
      count: 0,
      tip: 'If stuck past 2.5 minutes, flag the question and return in the second pass.',
    },
  ]

  const checklistItems =
    stats.topTags.length >= 3
      ? stats.topTags
      : [...stats.topTags, ...defaultChecklist].slice(0, 3)

  return (
    <div className="space-y-6">
      {/* Prominent Pre-Test Red Alert Card */}
      <section className="relative overflow-hidden rounded-2xl border border-rose-500/35 bg-gradient-to-br from-rose-500/12 via-zinc-900/90 to-zinc-950 p-6">
        <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-rose-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold tracking-tight text-zinc-100">
                  Pre-Test Red Alert
                </h2>
                <span className="rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                  Read before next mock
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                {stats.topTags.length > 0
                  ? 'Your top recurring mistake triggers ranked by frequency:'
                  : 'Log a few mistakes to personalize this checklist. Start with these core checks:'}
              </p>
            </div>
          </div>

          {typeof onNavigate === 'function' && (
            <button
              type="button"
              onClick={() => onNavigate('vault')}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              Review Vault
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <ul className="relative mt-5 grid gap-3 md:grid-cols-3">
          {checklistItems.map((item, idx) => (
            <li
              key={`${item.tag}-${idx}`}
              className="flex flex-col justify-between rounded-xl border border-rose-500/20 bg-zinc-950/75 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  {item.tag}
                </span>
                {item.count > 0 && (
                  <span className="shrink-0 rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                    {item.count}x
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                {item.tip || 'Double-check this exact step during your final 5-second verification.'}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Top Row: 3 KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          label="Total Mistakes Logged"
          value={stats.totalMistakes}
          subtitle="Across Physics, Chemistry & Maths"
          icon={Target}
          accent="indigo"
        />
        <StatCard
          label="Marks Lost to Silly Mistakes"
          value={`-${stats.sillyMarksLost}`}
          subtitle={`${stats.sillyCount} non-Concept slips × 5 marks (-4 missed, -1 neg)`}
          icon={TrendingDown}
          accent="rose"
        />
        <StatCard
          label="Top Weak Subject"
          value={stats.topWeakSubject ? stats.topWeakSubject.name : '—'}
          subtitle={
            stats.topWeakSubject
              ? `${stats.topWeakSubject.count} logged mistake${stats.topWeakSubject.count === 1 ? '' : 's'} so far`
              : 'Log your first mistake to detect weak spots'
          }
          icon={BookOpen}
          accent="emerald"
        />
      </div>

      {/* Two Responsive Charts Side-by-Side */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Donut / Pie Chart: Mistakes by Category */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-zinc-100">Mistakes by Category</h3>
            <p className="text-xs text-zinc-400">
              Concept vs. Calculation vs. Reading vs. Panic
            </p>
          </div>

          <div className="h-64 w-full">
            {stats.totalMistakes === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
                No mistakes logged yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.categoryData.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={4}
                    stroke="none"
                  >
                    {stats.categoryData
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181b',
                      borderColor: '#27272a',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f4f4f5',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {stats.categoryData.map((entry) => (
              <div
                key={entry.key}
                className="flex items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-2.5 py-2 text-xs"
              >
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                  {entry.name}
                </span>
                <span className="font-semibold text-zinc-100">{entry.value}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Bar Chart: Mistakes by Subject */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-zinc-100">Mistakes by Subject</h3>
            <p className="text-xs text-zinc-400">
              Volume of logged errors across Physics, Chemistry &amp; Maths
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.subjectData}
                margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#a1a1aa"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#27272a', opacity: 0.35 }}
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: '#27272a',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#f4f4f5',
                  }}
                />
                <Bar dataKey="count" name="Mistakes" radius={[8, 8, 0, 0]} maxBarSize={64}>
                  {stats.subjectData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {stats.subjectData.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-2.5 py-2 text-xs"
              >
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                  {entry.name}
                </span>
                <span className="font-semibold text-zinc-100">{entry.count}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
