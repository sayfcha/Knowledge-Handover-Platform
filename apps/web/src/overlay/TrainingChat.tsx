// Training chatbot for one journey phase. Opens from the Journey rail: Cosmina poses
// each captured "what would Jacob do?" question as a chat turn; the trainee picks an
// answer and gets the reasoning. Scored via the shared XP/progress store. Same
// gamified idea as the original Train tab, scoped per journey phase.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { trainingForPhase } from '../data/training'
import { COSMINA, JACOB } from '../data/persona'
import { useProgress } from '../store/progress'
import { SourceChip, dedupeSourceIds } from '../components/common'

type Turn =
  | { who: 'coach'; text: string }
  | { who: 'cosmina'; text: string }
  | { who: 'result'; correct: boolean; explanation: string; sourceIds?: string[] }

export function TrainingChat({ phaseKey, onClose }: { phaseKey: string; onClose: () => void }) {
  const training = trainingForPhase(phaseKey)
  const { completeScenario } = useProgress()
  const [qi, setQi] = useState(0)
  const [score, setScore] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [done, setDone] = useState(false)
  const [feed, setFeed] = useState<Turn[]>([])
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const q = training?.questions[qi]

  // Seed the conversation when a question becomes active.
  useEffect(() => {
    if (!q) return
    setAnswered(false)
    setFeed((f) => [
      ...f,
      { who: 'coach', text: q.situation },
      { who: 'cosmina', text: q.cosmina?.ask ?? q.question },
    ])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qi])

  // Auto-scroll to the newest turn.
  useEffect(() => {
    const el = scrollRef.current
    if (el) requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }))
  }, [feed, done])

  if (!training || !q) {
    return (
      <div style={wrap}>
        <Head label="Training" onClose={onClose} />
        <div style={{ padding: 16, color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>
          No training available for this phase yet.
        </div>
      </div>
    )
  }

  function answer(optId: string) {
    if (answered || !q) return
    const opt = q.options.find((o) => o.id === optId)!
    setAnswered(true)
    if (opt.correct) setScore((s) => s + 1)
    setFeed((f) => [
      ...f,
      { who: 'cosmina', text: opt.correct ? q.cosmina?.reactCorrect ?? 'Correct.' : q.cosmina?.reactWrong ?? 'Not quite.' },
      { who: 'result', correct: opt.correct, explanation: opt.explanation, sourceIds: q.sourceIds },
    ])
  }

  function next() {
    if (qi + 1 < training!.questions.length) {
      setQi((i) => i + 1)
    } else {
      // Award XP scaled by how many were right; mark this phase scenario complete.
      const earned = Math.round((score / training!.questions.length) * training!.xp)
      completeScenario(`train-${phaseKey}`, training!.label, earned)
      setDone(true)
    }
  }

  const total = training.questions.length

  return (
    <div style={wrap}>
      <Head label={`Training · ${training.label}`} onClose={onClose} />
      <div style={progressBar}>
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>{training.blurb}</span>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#f59e0b' }}>
          {done ? 'Done' : `Q${qi + 1}/${total}`}
        </span>
      </div>

      <div ref={scrollRef} style={body}>
        {feed.map((t, i) => (
          <TurnRow key={i} turn={t} />
        ))}

        {done && (
          <div style={summaryCard}>
            <div style={{ fontSize: 22 }}>{score === total ? '🏆' : score > 0 ? '✅' : '📘'}</div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>
              {score}/{total} correct
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>
              {score === total
                ? `You can channel Jacob on ${training.label}.`
                : 'Review the reasoning and try again to master this phase.'}
            </div>
          </div>
        )}
      </div>

      {/* action bar */}
      <div style={actionBar}>
        {!done && !answered && (
          <div style={optsCol}>
            {q.options.map((o) => (
              <button key={o.id} style={optBtn} onClick={() => answer(o.id)}>
                {o.label}
              </button>
            ))}
          </div>
        )}
        {!done && answered && (
          <button style={primaryBtn} onClick={next}>
            {qi + 1 < total ? 'Next question →' : 'Finish'}
          </button>
        )}
        {done && (
          <button style={primaryBtn} onClick={onClose}>
            Back to Jacob
          </button>
        )}
      </div>
    </div>
  )
}

function TurnRow({ turn }: { turn: Turn }) {
  if (turn.who === 'coach') {
    return (
      <div style={coachRow}>
        <span style={avatar}>{JACOB.avatar}</span>
        <div style={coachBubble}>{turn.text}</div>
      </div>
    )
  }
  if (turn.who === 'cosmina') {
    return (
      <div style={cosminaRow}>
        <div style={cosminaBubble}>{turn.text}</div>
        <span style={avatar}>{COSMINA.avatar}</span>
      </div>
    )
  }
  return (
    <div style={{ ...resultCard, borderColor: turn.correct ? 'rgba(16,185,129,0.4)' : 'rgba(244,63,94,0.4)' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: turn.correct ? '#34d399' : '#fb7185' }}>
        {turn.correct ? '✓ Correct' : '✗ Not the call Jacob makes'}
      </div>
      <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'rgba(255,255,255,0.85)', marginTop: 4 }}>
        {turn.explanation}
      </div>
      {turn.sourceIds && turn.sourceIds.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {dedupeSourceIds(turn.sourceIds).map((id) => (
            <SourceChip key={id} chunkId={id} />
          ))}
        </div>
      )}
    </div>
  )
}

function Head({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <div style={head}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 14 }}>🎓</span>
        <span style={{ fontSize: 13, fontWeight: 700 }}>{label}</span>
      </div>
      <button style={closeBtn} onClick={onClose} title="Close training">
        ✕
      </button>
    </div>
  )
}

const wrap: CSSProperties = { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }
const head: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 12px',
  borderBottom: '1px solid rgba(255,255,255,0.07)',
  flex: '0 0 auto',
}
const closeBtn: CSSProperties = {
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.1)',
  color: 'white',
  borderRadius: 8,
  width: 26,
  height: 26,
  cursor: 'pointer',
  fontSize: 12,
}
const progressBar: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  padding: '8px 12px',
  borderBottom: '1px solid rgba(255,255,255,0.05)',
  flex: '0 0 auto',
}
const body: CSSProperties = {
  flex: '1 1 auto',
  minHeight: 0,
  overflowY: 'auto',
  padding: 12,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
}
const avatar: CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: 999,
  background: 'rgba(255,255,255,0.08)',
  display: 'grid',
  placeItems: 'center',
  fontSize: 14,
  flex: '0 0 auto',
}
const coachRow: CSSProperties = { display: 'flex', gap: 8, alignItems: 'flex-start' }
const cosminaRow: CSSProperties = { display: 'flex', gap: 8, alignItems: 'flex-start', justifyContent: 'flex-end' }
const coachBubble: CSSProperties = {
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: '4px 14px 14px 14px',
  padding: '8px 11px',
  fontSize: 12.5,
  lineHeight: 1.5,
  color: 'rgba(255,255,255,0.9)',
  maxWidth: '85%',
}
const cosminaBubble: CSSProperties = {
  background: 'rgba(245,158,11,0.12)',
  border: '1px solid rgba(245,158,11,0.25)',
  borderRadius: '14px 4px 14px 14px',
  padding: '8px 11px',
  fontSize: 12.5,
  lineHeight: 1.5,
  color: '#fde6c4',
  maxWidth: '85%',
}
const resultCard: CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid',
  borderRadius: 12,
  padding: 11,
}
const summaryCard: CSSProperties = {
  textAlign: 'center',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 14,
  padding: 16,
}
const actionBar: CSSProperties = { borderTop: '1px solid rgba(255,255,255,0.08)', padding: 10, flex: '0 0 auto' }
const optsCol: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 }
const optBtn: CSSProperties = {
  textAlign: 'left',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.12)',
  color: 'rgba(255,255,255,0.92)',
  borderRadius: 10,
  padding: '9px 11px',
  fontSize: 12.5,
  cursor: 'pointer',
}
const primaryBtn: CSSProperties = {
  width: '100%',
  background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
  border: 'none',
  color: '#fff',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
  fontWeight: 700,
  cursor: 'pointer',
}
