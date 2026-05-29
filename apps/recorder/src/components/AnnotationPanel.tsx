import { useState, type JSX } from 'react'

interface Props {
  /** The most recent captured frame; annotations attach to it. */
  frameId: string | null
}

export function AnnotationPanel({ frameId }: Props): JSX.Element {
  const [note, setNote] = useState('')
  const [tags, setTags] = useState('')
  const [action, setAction] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const canSave = Boolean(frameId) && !saving && (note.trim() || tags.trim() || action.trim())

  async function save(): Promise<void> {
    if (!frameId) return
    setSaving(true)
    setSaved(false)
    try {
      const result = await window.api.saveAnnotation({
        frameId,
        note: note.trim() || undefined,
        actionDescription: action.trim() || undefined,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      })
      if (result.ok) {
        setSaved(true)
        window.setTimeout(() => setSaved(false), 2500)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="no-drag space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Annotate current step
        </h2>
        {saved && <span className="text-xs font-medium text-emerald-400">Saved ✓</span>}
      </div>

      <input
        value={action}
        onChange={(e) => setAction(e.target.value)}
        placeholder="What are you doing? (action)"
        className="w-full rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
      />

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Notes / context…"
        rows={3}
        className="w-full resize-none rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
      />

      <input
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        placeholder="tags, comma, separated"
        className="w-full rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
      />

      <button
        onClick={() => void save()}
        disabled={!canSave}
        className="w-full rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
      >
        {saving ? 'Saving…' : frameId ? 'Save annotation' : 'Waiting for a frame…'}
      </button>
    </div>
  )
}
