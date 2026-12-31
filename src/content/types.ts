import type { DemoId } from '../audio/demos'

/** Lesson text. `{pan}` shows that word from the glossary, and `{pan|panned}` shows it with other wording. */
export type Text = string

export interface Question {
  ask: string
  choices: readonly string[]
  /** Which choice is right, counting from 0. */
  answer: number
  why: string
}

export interface Tool {
  to: string
  label: string
}

export interface Demo {
  id: DemoId
  listen: Text
  /** One name for each version, in the order the demo makes them. */
  names: readonly string[]
}

export interface Lesson {
  id: string
  group: string
  title: string
  /** Fine to skip for now. Never locked. */
  later?: boolean
  what: Text
  why: Text
  when: Text
  /** Steps in this app. Words in “curly quotes” are controls, and a test checks that each one exists. */
  how: readonly Text[]
  example: Text
  /** Shown when the studio can't do this yet. */
  missing?: Text
  demo?: Demo
  tools: readonly Tool[]
  questions: readonly Question[]
}

export type ActivityId =
  | 'notes' | 'sharps' | 'chords' | 'rhythm' | 'tempo' | 'meter' | 'progressions' | 'structure' | 'scales' | 'keys' | 'intervals' | 'circle'

export interface Topic {
  id: ActivityId
  title: string
  short: string
  later?: boolean
  say: readonly Text[]
  /** What to do with the interactive part. */
  try: Text
  guitar: Text
  /** Chord diagrams to show with the guitar example. */
  chords?: readonly string[]
  tools: readonly Tool[]
  questions: readonly Question[]
}
