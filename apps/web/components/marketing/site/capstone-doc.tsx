/**
 * The nine sample capstone documents, drawn as SVG (server component).
 *
 * Each one shows the kind of page a learner writes at the end of a module. They are
 * drawings, not screenshots: crisp at every size, a few kilobytes each, and coloured
 * from the theme tokens. `n` is the capstone number, 1 to 9, and matches
 * HOME_CAPSTONES in config/marketing.ts.
 */

import type { CSSProperties, ReactNode } from 'react'

import { padIndex } from '@/config/marketing'
import { cn } from '@/lib/utils'

const INK = 'var(--color-foreground)'
const MUTED = 'var(--color-ink-muted)'
const LINE = 'var(--color-border)'
const LINE_STRONG = 'var(--color-border-strong)'
const PAGE = 'var(--color-background)'
const PAPER = 'var(--color-surface)'
const SOFT = 'var(--color-surface-muted)'
const SKILL = 'var(--skill)'
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'
const tint = (percent: number) => `color-mix(in srgb, var(--skill) ${percent}%, var(--color-surface))`

type Anchor = 'start' | 'middle' | 'end'

interface TxtProps {
  x: number
  y: number
  size?: number
  weight?: number
  fill?: string
  anchor?: Anchor
  mono?: boolean
  children: ReactNode
}

function Txt({ x, y, size = 9, weight = 400, fill = INK, anchor = 'start', mono, children }: TxtProps) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} fontFamily={mono ? MONO : undefined}>
      {children}
    </text>
  )
}

interface NodeProps {
  x: number
  y: number
  w: number
  h: number
  label: string
  stroke?: string
  fill?: string
  size?: number
  weight?: number
}

function Node({ x, y, w, h, label, stroke = LINE, fill = PAPER, size = 8.5, weight = 500 }: NodeProps) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={5} fill={fill} stroke={stroke} />
      <Txt x={x + w / 2} y={y + h / 2 + size * 0.36} size={size} weight={weight} anchor="middle">
        {label}
      </Txt>
    </>
  )
}

function OpportunityBrief() {
  const jobs = [
    ['When', 'I set up a new workspace'],
    ['I want', 'my team working in it quickly'],
    ['So that', 'the switch feels worth it'],
  ]
  return (
    <>
      <Txt x={20} y={60} weight={600}>Problem statement</Txt>
      <Txt x={20} y={76} fill={MUTED}>New workspace owners stall during setup. Many never</Txt>
      <Txt x={20} y={89} fill={MUTED}>invite a teammate, and most of those stop returning</Txt>
      <Txt x={20} y={102} fill={MUTED}>within their first two weeks.</Txt>
      <Txt x={20} y={132} weight={600}>Jobs to be done</Txt>
      <rect x={20} y={142} width={360} height={90} rx={6} fill="none" stroke={LINE} />
      <line x1={92} y1={142} x2={92} y2={232} stroke={LINE} />
      {jobs.map(([label, text], i) => (
        <g key={label}>
          {i > 0 ? <line x1={20} y1={142 + i * 30} x2={380} y2={142 + i * 30} stroke={LINE} /> : null}
          <Txt x={32} y={161 + i * 30} size={8.5} weight={500} fill={SKILL} mono>{label}</Txt>
          <Txt x={104} y={161 + i * 30}>{text}</Txt>
        </g>
      ))}
      <Txt x={20} y={258} size={8.5} fill={MUTED}>Evidence: owner calls, setup funnel</Txt>
    </>
  )
}

function SolutionTree() {
  const branches = [
    ['Owners set up alone', 'Invite during setup', 'Owner calls'],
    ['Empty first screen', 'Starter project', 'Prototype test'],
    ['Invite is hidden', 'Move invite forward', 'A/B test'],
  ]
  return (
    <>
      <Node x={120} y={48} w={160} h={26} label="Teams active in week one" stroke={SKILL} fill={tint(12)} size={9} weight={600} />
      {branches.map(([opportunity, solution, test], i) => {
        const x = 16 + i * 128
        const cx = x + 56
        return (
          <g key={opportunity}>
            <path d={`M200 74V90H${cx}V104M${cx} 134V160M${cx} 188V214`} fill="none" stroke={LINE_STRONG} />
            <Node x={x} y={104} w={112} h={30} label={opportunity} />
            <Node x={x} y={160} w={112} h={28} label={solution} fill={PAGE} />
            <rect x={x + 14} y={214} width={84} height={22} rx={11} fill={tint(12)} />
            <Txt x={cx} y={228.5} size={8} weight={500} fill={SKILL} anchor="middle">{test}</Txt>
          </g>
        )
      })}
      <Txt x={200} y={262} size={8.5} fill={MUTED} anchor="middle">Outcome, opportunities, solutions, tests</Txt>
    </>
  )
}

function DesignSpec() {
  const pins = [
    [160, 93],
    [222, 137],
    [176, 236],
  ]
  const notes = [
    ['Ask who the work is for', 'before showing the workspace'],
    ['Invite sits in setup', 'not behind settings'],
    ['Skip stays visible', 'and returns on first share'],
  ]
  return (
    <>
      <rect x={20} y={50} width={214} height={212} rx={8} fill={PAGE} stroke={LINE} />
      <rect x={20} y={50} width={214} height={22} rx={8} fill={PAPER} stroke={LINE} />
      <rect x={36} y={88} width={120} height={10} rx={3} fill={LINE_STRONG} />
      <rect x={36} y={106} width={170} height={6} rx={3} fill={LINE} />
      {[70, 96, 54].map((width, i) => (
        <g key={width}>
          <rect x={36} y={126 + i * 30} width={182} height={22} rx={5} fill={PAPER} stroke={LINE} />
          <rect x={44} y={134 + i * 30} width={width} height={6} rx={3} fill={LINE} />
        </g>
      ))}
      <rect x={36} y={224} width={86} height={24} rx={6} fill={SKILL} />
      <rect x={132} y={233} width={40} height={6} rx={3} fill={LINE_STRONG} />
      {pins.map(([x, y], i) => (
        <g key={x}>
          <circle cx={x} cy={y} r={9} fill={SKILL} stroke={PAPER} strokeWidth={2} />
          <Txt x={x} y={y + 3.2} weight={600} fill={PAPER} anchor="middle">{i + 1}</Txt>
        </g>
      ))}
      {notes.map(([head, body], i) => (
        <g key={head}>
          <circle cx={258} cy={70 + i * 62} r={8} fill={tint(14)} />
          <Txt x={258} y={73 + i * 62} size={8.5} weight={600} fill={SKILL} anchor="middle">{i + 1}</Txt>
          <Txt x={274} y={73 + i * 62} size={8.5} weight={600}>{head}</Txt>
          <Txt x={274} y={86 + i * 62} size={8} fill={MUTED}>{body}</Txt>
        </g>
      ))}
    </>
  )
}

function Roadmap() {
  const bars: { name: string; x: number; w: number; fill?: string }[] = [
    { name: 'Invite step in setup', x: 132, w: 76, fill: SKILL },
    { name: 'Shared first project', x: 160, w: 124, fill: tint(22) },
    { name: 'Empty state rewrite', x: 218, w: 76, fill: tint(22) },
    { name: 'Onboarding checklist', x: 240, w: 96, fill: tint(10) },
    { name: 'Templates', x: 306, w: 72 },
  ]
  return (
    <>
      {['Now', 'Next', 'Later'].map((label, i) => (
        <g key={label}>
          <Txt x={132 + i * 86} y={58} size={8.5} weight={500} fill={MUTED} mono>{label}</Txt>
          <line x1={128 + i * 86} y1={66} x2={128 + i * 86} y2={246} stroke={LINE} strokeDasharray="2 3" />
        </g>
      ))}
      <line x1={20} y1={66} x2={386} y2={66} stroke={LINE} />
      {bars.map((bar, i) => (
        <g key={bar.name}>
          <Txt x={20} y={94 + i * 34} size={8.5} weight={500}>{bar.name}</Txt>
          <rect
            x={bar.x}
            y={80 + i * 34}
            width={bar.w}
            height={22}
            rx={5}
            fill={bar.fill ?? 'none'}
            stroke={bar.fill ? undefined : LINE_STRONG}
            strokeDasharray={bar.fill ? undefined : '3 3'}
          />
        </g>
      ))}
      <Txt x={20} y={264} size={8.5} fill={MUTED}>Templates wait: they help owners who stay</Txt>
    </>
  )
}

function MetricTree() {
  const bars = [
    { name: 'Control', h: 78, fill: LINE_STRONG },
    { name: 'Variant', h: 122, fill: SKILL },
  ]
  return (
    <>
      <Node x={20} y={52} w={150} h={26} label="North star: active teams" stroke={SKILL} fill={tint(12)} weight={600} />
      {['Teams with two people', 'Setup completed', 'Week-two return'].map((label, i) => (
        <g key={label}>
          <path d={`M36 78V${113 + i * 40}H52`} fill="none" stroke={LINE_STRONG} />
          <Node x={52} y={100 + i * 40} w={132} h={26} label={label} />
        </g>
      ))}
      <Txt x={52} y={236} size={8.5} fill={MUTED}>Guardrail: setup time</Txt>
      <rect x={214} y={52} width={166} height={206} rx={6} fill={PAGE} stroke={LINE} />
      <Txt x={226} y={70} size={8.5} weight={600}>Experiment readout</Txt>
      <line x1={232} y1={226} x2={364} y2={226} stroke={LINE_STRONG} />
      {bars.map((bar, i) => {
        const x = 250 + i * 62
        const top = 226 - bar.h
        return (
          <g key={bar.name}>
            <rect x={x} y={top} width={34} height={bar.h} rx={4} fill={bar.fill} />
            <path
              d={`M${x + 17} ${top - 12}V${top + 12}M${x + 11} ${top - 12}H${x + 23}M${x + 11} ${top + 12}H${x + 23}`}
              fill="none"
              stroke={INK}
            />
            <Txt x={x + 17} y={242} size={8.5} weight={500} fill={MUTED} anchor="middle">{bar.name}</Txt>
          </g>
        )
      })}
    </>
  )
}

function StakeholderMap() {
  const quadrants: [number, number, string][] = [
    [72, 64, 'Keep satisfied'],
    [222, 64, 'Manage closely'],
    [72, 162, 'Monitor'],
    [222, 162, 'Keep informed'],
  ]
  const people: [number, number, string, boolean][] = [
    [300, 96, 'Eng lead', true],
    [262, 122, 'Design', true],
    [128, 104, 'Finance', false],
    [296, 204, 'Support', false],
    [140, 212, 'Legal', false],
    [330, 78, 'CEO', true],
  ]
  return (
    <>
      <rect x={64} y={50} width={300} height={196} rx={6} fill={PAPER} stroke={LINE} />
      <rect x={214} y={50} width={150} height={98} fill={tint(10)} />
      <path d="M214 50V246M64 148H364" stroke={LINE} />
      {quadrants.map(([x, y, label]) => (
        <Txt key={label} x={x} y={y} size={8} fill={MUTED} mono>{label}</Txt>
      ))}
      {people.map(([x, y, label, close]) => (
        <g key={label}>
          <circle cx={x} cy={y} r={5} fill={close ? SKILL : LINE_STRONG} />
          <Txt x={x + 9} y={y + 3} size={8.5} weight={500}>{label}</Txt>
        </g>
      ))}
      <Txt x={214} y={264} size={8.5} fill={MUTED} anchor="middle">Interest</Txt>
      <g transform="rotate(-90 46 148)">
        <Txt x={46} y={148} size={8.5} fill={MUTED} anchor="middle">Influence</Txt>
      </g>
    </>
  )
}

function TradeoffBrief() {
  const options: [string, number[]][] = [
    ['Build in house', [1, 1, 3, 2]],
    ['Buy a vendor', [3, 2, 1, 2]],
    ['Partner API', [2, 3, 2, 3]],
    ['Do nothing', [3, 3, 1, 1]],
  ]
  return (
    <>
      <rect x={20} y={50} width={360} height={201} rx={6} fill={PAPER} stroke={LINE} />
      <rect x={20.5} y={122} width={359} height={43} fill={tint(12)} />
      {['Speed', 'Cost', 'Control', 'Risk'].map((label, i) => (
        <Txt key={label} x={152 + i * 62} y={68} size={8.5} weight={500} fill={MUTED} anchor="middle" mono>{label}</Txt>
      ))}
      {options.map(([name, scores], row) => (
        <g key={name}>
          <line x1={20} y1={79 + row * 43} x2={380} y2={79 + row * 43} stroke={LINE} />
          <Txt x={32} y={104 + row * 43} weight={row === 1 ? 600 : 500}>{name}</Txt>
          {scores.map((score, col) =>
            [0, 1, 2].map((dot) => (
              <circle
                key={`${col}-${dot}`}
                cx={142 + col * 62 + dot * 10}
                cy={101 + row * 43}
                r={3.5}
                fill={dot >= score ? LINE : row === 1 ? SKILL : INK}
              />
            )),
          )}
        </g>
      ))}
      <Txt x={20} y={269} weight={600}>Recommendation: buy now, revisit at scale</Txt>
    </>
  )
}

function FullPrd() {
  const requirements: [string, 'Must' | 'Should' | 'Could'][] = [
    ['Invite step in setup', 'Must'],
    ['Skip and resume later', 'Must'],
    ['Shared first project', 'Should'],
    ['Role presets', 'Should'],
    ['Templates', 'Could'],
  ]
  const pill = {
    Must: { fill: SKILL, text: PAPER },
    Should: { fill: tint(14), text: SKILL },
    Could: { fill: SOFT, text: MUTED },
  }
  return (
    <>
      <line x1={132} y1={34} x2={132} y2={280} stroke={LINE} />
      <rect x={10} y={130} width={112} height={22} rx={5} fill={tint(12)} />
      {['Problem', 'Goals', 'Users', 'Requirements', 'Metrics', 'Risks', 'Rollout'].map((label, i) => (
        <g key={label}>
          <Txt x={20} y={60 + i * 28} size={8.5} fill={MUTED} mono>{i + 1}</Txt>
          <Txt x={36} y={60 + i * 28} weight={i === 3 ? 600 : 400} fill={i === 3 ? SKILL : INK}>{label}</Txt>
        </g>
      ))}
      <Txt x={148} y={60} size={10} weight={600}>4. Requirements</Txt>
      {requirements.map(([name, priority], i) => {
        const y = 74 + i * 36
        return (
          <g key={name}>
            <rect x={148} y={y} width={232} height={28} rx={5} fill={PAPER} stroke={LINE} />
            <Txt x={158} y={y + 17.5} size={8} weight={500} fill={MUTED} mono>{`R${i + 1}`}</Txt>
            <Txt x={180} y={y + 17.5} size={8.5} weight={500}>{name}</Txt>
            <rect x={328} y={y + 6} width={44} height={16} rx={8} fill={pill[priority].fill} />
            <Txt x={350} y={y + 17} size={7.5} weight={600} fill={pill[priority].text} anchor="middle">{priority}</Txt>
          </g>
        )
      })}
    </>
  )
}

function CaseStudy() {
  const line = 'M20 244L70 238L120 240L170 222L220 214L270 192L320 184L380 170'
  return (
    <>
      <Txt x={20} y={66} size={8.5} weight={500} fill={MUTED} mono>End-to-end product case study</Txt>
      <Txt x={20} y={94} size={19} weight={700}>From empty workspace</Txt>
      <Txt x={20} y={117} size={19} weight={700}>to active team</Txt>
      {['Context', 'Problem', 'Approach', 'Result', 'Next'].map((label, i) => (
        <g key={label}>
          <rect x={20 + i * 72} y={134} width={64} height={20} rx={10} fill={i === 3 ? tint(12) : SOFT} />
          <Txt x={52 + i * 72} y={147.5} size={8} weight={500} fill={i === 3 ? SKILL : MUTED} anchor="middle">{label}</Txt>
        </g>
      ))}
      <path d={`${line}V258H20Z`} fill={tint(10)} />
      <path d={line} fill="none" stroke={SKILL} strokeWidth={2} strokeLinejoin="round" />
      <line x1={20} y1={258} x2={380} y2={258} stroke={LINE} />
      <line x1={170} y1={170} x2={170} y2={258} stroke={LINE_STRONG} strokeDasharray="2 3" />
      <Txt x={176} y={180} size={8} weight={500} fill={MUTED}>Invite step ships</Txt>
    </>
  )
}

/** Drawing, short title and skill for each capstone, in module order. */
const DOCS = [
  { title: 'Opportunity brief', skill: 'strategy', Body: OpportunityBrief },
  { title: 'Opportunity solution tree', skill: 'discovery', Body: SolutionTree },
  { title: 'UX design spec', skill: 'design', Body: DesignSpec },
  { title: 'Quarterly roadmap', skill: 'execution', Body: Roadmap },
  { title: 'Metric tree and A/B spec', skill: 'growth', Body: MetricTree },
  { title: 'Stakeholder alignment plan', skill: 'leadership', Body: StakeholderMap },
  { title: 'Technical tradeoff brief', skill: 'technical', Body: TradeoffBrief },
  { title: 'Full PRD', skill: 'execution', Body: FullPrd },
  { title: 'Product case study', skill: 'strategy', Body: CaseStudy },
] as const

export function CapstoneDoc({ n, className }: { n: number; className?: string }) {
  const doc = DOCS[n - 1]
  if (!doc) return null
  const { title, skill, Body } = doc
  return (
    <svg
      viewBox="0 0 400 280"
      role="img"
      aria-label={`${title}, sample document`}
      style={{ '--skill': `var(--color-skill-${skill})` } as CSSProperties}
      className={cn('block h-auto w-full rounded-[10px] border border-border bg-surface', className)}
    >
      <rect width={400} height={34} fill={PAGE} />
      <line x1={0} y1={34} x2={400} y2={34} stroke={LINE} />
      <circle cx={18} cy={17} r={4} fill={SKILL} />
      <Txt x={30} y={20.5} size={10} weight={600}>{title}</Txt>
      <Txt x={384} y={20.5} size={8.5} fill={MUTED} anchor="end" mono>{`CAP-${padIndex(n)}`}</Txt>
      <Body />
    </svg>
  )
}
