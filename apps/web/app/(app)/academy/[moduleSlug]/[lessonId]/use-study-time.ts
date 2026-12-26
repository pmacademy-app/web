'use client'

import { useEffect, useRef } from 'react'
import type { TabType } from './lesson-tabs'

/** Seconds without a touch, key or scroll after which the reader is taken to be away. */
const IDLE_AFTER = 120
const SEND_EVERY = 60

/** 0 opened, 1 a quarter read, 2 half read, 3 three quarters read, 4 read to the end, 5 quiz opened. */
export function studyStage(tab: TabType, scrolled: number): number {
  if (tab === 'quiz') return 5
  if (tab !== 'theory') return 0
  // The last few percent are the footer and the button under the text.
  return scrolled >= 95 ? 4 : Math.floor(Math.max(0, scrolled) / 25)
}

/** Reports time spent on this lesson, in any tab, and how far it was read. Measurement only. */
export function useStudyTime(lessonId: string, tab: TabType) {
  const tabRef = useRef(tab)
  const stageRef = useRef(0)

  useEffect(() => {
    tabRef.current = tab
    stageRef.current = Math.max(stageRef.current, studyStage(tab, 0))
  }, [tab])

  useEffect(() => {
    let seconds = 0
    let idle = 0
    let sentStage = -1

    const send = () => {
      if (seconds === 0 && stageRef.current <= sentStage) return
      const body = JSON.stringify({ seconds, stage: stageRef.current })
      seconds = 0
      sentStage = stageRef.current
      void fetch(`/api/v2/lessons/${lessonId}/study`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => undefined)
    }
    const active = () => {
      idle = 0
    }
    const onScroll = () => {
      active()
      const room = document.documentElement.scrollHeight - window.innerHeight
      const scrolled = room <= 0 ? 0 : (window.scrollY / room) * 100
      stageRef.current = Math.max(stageRef.current, studyStage(tabRef.current, scrolled))
    }
    const onHide = () => {
      if (document.hidden) send()
    }

    const timer = setInterval(() => {
      if (document.hidden || idle >= IDLE_AFTER) return
      idle += 1
      seconds += 1
      if (seconds >= SEND_EVERY) send()
    }, 1000)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pointerdown', active, { passive: true })
    window.addEventListener('keydown', active)
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', send)
    return () => {
      clearInterval(timer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointerdown', active)
      window.removeEventListener('keydown', active)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', send)
      send()
      stageRef.current = 0
    }
  }, [lessonId])
}
