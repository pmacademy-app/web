'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { apiPost } from '@/lib/api/client'

/** `conflict`: the server refused this text for good (already submitted or approved). */
export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'conflict'

interface UseCapstoneAutosaveOptions {
  moduleSlug: string
  /**
   * The signed-in learner's id. The local backup is keyed by it, so drafts never leak
   * between learners on a shared browser. While it is unknown (null/undefined) the hook
   * neither reads nor writes local storage; network saves still run.
   */
  userId: string | null | undefined
  initialContent: string
  isLocked?: boolean
  /** Editing a capstone sent back for changes: the revision has its own local backup. */
  revision?: boolean
  /** Edition of the brief. Text typed on the first one is never overwritten by a newer one. */
  edition?: number
  debounceMs?: number
}

interface UseCapstoneAutosaveReturn {
  content: string
  setContent: (value: string | ((prev: string) => string)) => void
  status: AutosaveStatus
  lastSavedAt: Date | null
  error: string | null
  saveNow: () => Promise<boolean>
  isDirty: boolean
  /** Removes this learner's local backup for the module (call after a successful submit). */
  clearLocalDraft: () => void
}

/** Pre-CQ-08 key. Not scoped to a user, so it is only ever deleted, never read. */
const LEGACY_STORAGE_KEY_PREFIX = 'pm_academy_capstone_draft_'

/** Browsers cap keepalive request bodies at 64 KiB; stay safely under it. */
const KEEPALIVE_BODY_LIMIT_BYTES = 60_000

export function capstoneDraftStorageKey(userId: string, moduleSlug: string): string {
  return `capstone-draft:${userId}:${moduleSlug}`
}

export function capstoneReflectionStorageKey(userId: string, moduleSlug: string): string {
  return `capstone-reflection:${userId}:${moduleSlug}`
}

export interface LocalBackup {
  text: string
  /**
   * Server texts this edit can sit on top of: the last confirmed one, plus recent sends whose
   * answer never arrived. `null` for a backup from before this format (plain text).
   */
  known: string[] | null
  /** Reflection backups only. */
  isPublic?: boolean
}

export function readLocalBackup(key: string): LocalBackup | null {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(key)
  } catch {
    return null
  }
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw) as LocalBackup & { v?: number }
    if (parsed?.v === 2 && typeof parsed.text === 'string' && Array.isArray(parsed.known)) return parsed
  } catch {
    // Plain text from the old format.
  }
  return { text: raw, known: null }
}

export function writeLocalBackup(key: string, backup: LocalBackup): void {
  try {
    window.localStorage.setItem(key, JSON.stringify({ v: 2, ...backup }))
  } catch {
    // Storage full or blocked: the network save is still the source of truth.
  }
}

export function removeLocalBackup(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore blocked storage.
  }
}

export function useCapstoneAutosave({
  moduleSlug,
  userId,
  initialContent,
  isLocked = false,
  revision = false,
  edition = 1,
  debounceMs = 2500,
}: UseCapstoneAutosaveOptions): UseCapstoneAutosaveReturn {
  // Local storage is read after mount (see the restore effect), never in the initializer,
  // so the first client render matches the server render.
  const [content, setContentState] = useState<string>(initialContent)
  const [prevInitialContent, setPrevInitialContent] = useState<string>(initialContent)
  const [status, setStatus] = useState<AutosaveStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState<boolean>(false)

  const baseKey = userId ? capstoneDraftStorageKey(userId, moduleSlug) : null
  const draftKey = baseKey && edition > 1 ? `${baseKey}:v${edition}` : baseKey
  const storageKey = draftKey && revision ? `${draftKey}:revision` : draftKey

  const contentRef = useRef(content)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hasPendingSaveRef = useRef(false)
  const saveSeqRef = useRef(0)
  const isMountedRef = useRef(true)
  const restoredKeyRef = useRef<string | null>(null)
  const knownRef = useRef<string[]>([initialContent])
  const conflictRef = useRef(false)

  // Keep the ref in step with state changes that did not go through setContent
  // (the initialContent adjustment below and the local restore).
  useEffect(() => {
    contentRef.current = content
  }, [content])

  useEffect(() => {
    knownRef.current = [initialContent]
  }, [initialContent])

  // Synchronize state when remote initialContent finishes loading (React-standard render adjustment)
  if (initialContent !== prevInitialContent) {
    setPrevInitialContent(initialContent)
    // Text the learner has not touched follows the source (a saved revision opening, for one).
    if (isLocked || content === prevInitialContent || content.trim() === '') {
      setContentState(initialContent)
      if (initialContent.trim().length > 0) {
        setLastSavedAt(new Date())
      }
    }
  }

  const performSave = useCallback(
    async (textToSave: string, options: { keepalive?: boolean } = {}): Promise<boolean> => {
      if (isLocked || conflictRef.current || !textToSave.trim()) return false

      const seq = ++saveSeqRef.current
      const isCurrent = () => isMountedRef.current && seq === saveSeqRef.current

      if (isMountedRef.current) {
        setStatus('saving')
        setError(null)
      }

      const body = JSON.stringify({ content: textToSave })
      const keepalive =
        options.keepalive === true && new TextEncoder().encode(body).length <= KEEPALIVE_BODY_LIMIT_BYTES

      // Recorded before sending: if the page closes before the answer, the server may hold this.
      const [base, ...sent] = knownRef.current
      knownRef.current = [base, ...sent.slice(-1), textToSave]
      const stored = storageKey ? readLocalBackup(storageKey) : null
      if (storageKey && stored) writeLocalBackup(storageKey, { text: stored.text, known: knownRef.current })

      try {
        const res = await apiPost<{ success?: boolean }>(
          `/api/capstones/${moduleSlug}/draft`,
          { content: textToSave },
          { keepalive }
        )

        if (!res.ok) {
          if (res.error.status === 409 && res.error.code === 'INVALID_STATE') {
            conflictRef.current = true
            if (storageKey) {
              writeLocalBackup(storageKey, { text: contentRef.current, known: knownRef.current })
            }
            if (isMountedRef.current) {
              setStatus('conflict')
              setError(res.error.message)
            }
            return false
          }
          throw new Error(`Server status ${res.error.status}`)
        }

        // The server has this text: drop the backup unless newer typing is in it.
        const latestSent = knownRef.current[knownRef.current.length - 1]
        knownRef.current = latestSent === textToSave ? [textToSave] : [textToSave, latestSent]
        const backup = storageKey ? readLocalBackup(storageKey) : null
        if (storageKey && backup) {
          if (backup.text === textToSave) removeLocalBackup(storageKey)
          else writeLocalBackup(storageKey, { text: backup.text, known: knownRef.current })
        }

        // A newer save (or newer typing) supersedes this response: do not let it mark the
        // editor as saved.
        if (isCurrent()) {
          setLastSavedAt(new Date())
          setStatus('saved')
          if (contentRef.current === textToSave) {
            setIsDirty(false)
          }
        }
        return true
      } catch (err) {
        console.warn('[useCapstoneAutosave] Draft save error:', err)
        if (isCurrent()) {
          setStatus('error')
          setError('Draft saved locally (offline or server error).')
        }
        return false
      }
    },
    [moduleSlug, isLocked, storageKey]
  )

  // Latest performSave for the unmount and pagehide flushes, which must not re-subscribe
  // (and therefore must not flush) every time the callback identity changes.
  const performSaveRef = useRef(performSave)
  useEffect(() => {
    performSaveRef.current = performSave
  }, [performSave])

  // Debounced network save of `text`. Marks the save pending first so the unmount and
  // pagehide flushes send it if the timer has not fired yet.
  const scheduleSave = useCallback(
    (text: string) => {
      if (timerRef.current) clearTimeout(timerRef.current)
      hasPendingSaveRef.current = true
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        hasPendingSaveRef.current = false
        void performSaveRef.current(text)
      }, debounceMs)
    },
    [debounceMs]
  )

  // Restore this learner's local backup once their id is known. The legacy unscoped key
  // could hold another learner's draft, so it is removed and never read.
  useEffect(() => {
    if (!userId || !storageKey || isLocked) return
    if (restoredKeyRef.current === storageKey) return
    restoredKeyRef.current = storageKey

    removeLocalBackup(`${LEGACY_STORAGE_KEY_PREFIX}${moduleSlug}`)

    let fromKey = storageKey
    let backup = readLocalBackup(storageKey)
    // A revision typed before revisions were saved sits, as plain text, under the draft key.
    if (!backup && revision && draftKey) {
      const old = readLocalBackup(draftKey)
      if (old && !old.known) {
        backup = old
        fromKey = draftKey
      }
    }
    if (!backup) return

    const { text, known } = backup
    if (text === initialContent) {
      removeLocalBackup(fromKey)
      return
    }
    // Old backups carry no history, so the old rule applies: the longer text wins.
    const unsynced = known
      ? text.trim().length > 0 && known.includes(initialContent)
      : text.trim().length > initialContent.trim().length
    if (!unsynced) return

    contentRef.current = text
    // Any in-flight save now describes stale content.
    saveSeqRef.current += 1
    setContentState(text)
    setIsDirty(true)
    if (fromKey !== storageKey) removeLocalBackup(fromKey)
    writeLocalBackup(storageKey, { text, known: knownRef.current })
    // The restored text exists only in this browser. Queue it for the server too, so it
    // is not lost if the learner leaves without typing (S3).
    scheduleSave(text)
  }, [userId, storageKey, draftKey, revision, initialContent, moduleSlug, isLocked, scheduleSave])

  const setContent = useCallback(
    (value: string | ((prev: string) => string)) => {
      if (isLocked) return

      // Compute outside the state updater so the updater stays pure (StrictMode double-invokes
      // updaters) and the side effects below run exactly once.
      const prev = contentRef.current
      const next = typeof value === 'function' ? value(prev) : value
      if (next === prev) return

      contentRef.current = next
      // Any in-flight save now describes stale content.
      saveSeqRef.current += 1
      setContentState(next)
      setIsDirty(true)
      setStatus(conflictRef.current ? 'conflict' : 'idle')

      // Back up every keystroke; only the network save is debounced.
      if (storageKey) writeLocalBackup(storageKey, { text: next, known: knownRef.current })

      scheduleSave(next)
    },
    [isLocked, scheduleSave, storageKey]
  )

  // Force immediate save (e.g., before submission)
  const saveNow = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    hasPendingSaveRef.current = false
    return performSave(contentRef.current)
  }, [performSave])

  const clearLocalDraft = useCallback(() => {
    if (storageKey) removeLocalBackup(storageKey)
  }, [storageKey])

  // Flush a pending debounced save when the page is hidden or the component unmounts,
  // instead of discarding it.
  useEffect(() => {
    isMountedRef.current = true

    const flushPending = () => {
      if (!hasPendingSaveRef.current) return
      hasPendingSaveRef.current = false
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      void performSaveRef.current(contentRef.current, { keepalive: true })
    }

    window.addEventListener('pagehide', flushPending)
    return () => {
      window.removeEventListener('pagehide', flushPending)
      isMountedRef.current = false
      flushPending()
    }
  }, [])

  return {
    content,
    setContent,
    status,
    lastSavedAt,
    error,
    saveNow,
    isDirty,
    clearLocalDraft,
  }
}
