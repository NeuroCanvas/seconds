/** Today's one sentence, with the day (YYYY-MM-DD) it was set on. */
export type Focus = { text: string; day: string }

/** One wait: how long Claude worked and how long it took you to come back. */
export type Wait = { day: string; waitS: number; backS: number }

/** One flash card: your own or a built-in one, switched on or off. */
export type Card = { id: string; text: string; isOn: boolean }

/** Which part of the Seconds pane is showing. */
export type Tab = 'guide' | 'cards'

declare module 'claude-code' {
  interface PluginState {
    seconds: {
      focus: Focus | null; card: number; isEditing: boolean
      cards: Card[]
      tab: Tab
      editingCard: string | null
    }
  }
}
