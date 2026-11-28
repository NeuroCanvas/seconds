import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Card, Focus, Tab, Wait } from '../types'

// A wait counts as "long" from this many seconds: only then are you likely to
// have wandered off, and only then does a notification call you back.
const LONG_WAIT_S = 20
const MAX_LOG = 1000

// The slogan: fixed behind the name, in the banner and in the pane.
const SLOGAN = 'return to what matters'

const focus = atom({ plugin: 'seconds', key: 'focus' } as const, null)
const card = atom({ plugin: 'seconds', key: 'card' } as const, 0)
const isEditing = atom({ plugin: 'seconds', key: 'isEditing' } as const, false)

// The cards: a different question with each message, so it never becomes wallpaper.
// Short, addressed to you, and always about attention or a choice of your own.
const DEFAULT_TEXTS = [
  'What do you want to give your attention to today?',
  'What is the one thing that matters today?',
  'Breathe out. Nothing is needed from you right now.',
  'Does this bring you closer to the life you want?',
  'Which promise to yourself are you keeping today?',
  'Your attention is yours. What do you choose?',
  'What can you leave undone today?',
  'Is this habit, or is this your choice?',
  'What is the smallest next step?',
  'Who do you want to be?',
  'Who are you once you reach your goal?',
  'Drop your shoulders. Then look again.',
  'What would make this light?',
  'A moment of waiting is a moment to choose.',
  'What are you saying yes to right now?',
] as const

const DEFAULT_CARDS: Card[] = DEFAULT_TEXTS.map((text, i) => ({
  id: `d${i}`,
  text,
  isOn: true,
}))

const cards = atom({ plugin: 'seconds', key: 'cards' } as const, DEFAULT_CARDS)
const tab = atom({ plugin: 'seconds', key: 'tab' } as const, 'guide' as Tab)
const editingCard = atom(
  { plugin: 'seconds', key: 'editingCard' } as const,
  null,
)

const isCard = (v: unknown): v is Card =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Card).id === 'string' &&
  typeof (v as Card).text === 'string' &&
  typeof (v as Card).isOn === 'boolean'

const ABOUT = 'seconds-about'

// The guide in the pane. The banner stays bare; the story lives here.
const GUIDE = `## Why

Every time you wait for an answer, your attention is up for grabs. A tab, a phone, a stray thought, and a few seconds turn into twenty minutes somewhere you never chose to be.

Seconds turns that gap around. Each wait becomes a small moment of *second attention*: instead of letting your attention drift to whatever pulls hardest, you place it, on purpose, on the direction you chose for yourself. Do that often enough and it stops being a reminder and becomes who you are.

## How it works

- **Your focus** sits above the prompt in your own words. Press **change your focus** whenever you want to set it again.
- **A card** sits behind the slogan at the top, a new one with every message. It is a question to glance at, not a task to finish.
- **A call back** arrives when a long answer is ready, naming your focus, so you return to what you were doing.

## Getting the most out of it

- **Write a direction, not a task.** "Build a calm business that runs without me" carries further than "finish the invoice page".
- **Or write who you want to be.** "Someone who finishes what they start" works on every task you touch.
- **Let the card pass through.** You do not have to answer it. One honest glance is enough.
- **Change your focus when you stop reading it.** Words you no longer see have done their work. Choose new ones.
- **Make the cards yours.** Under **Your cards** you switch cards off, rewrite them, or add questions in your own words.
- **Check in now and then.** \`/seconds\` shows how quickly you come back after waiting.

Everything stays on your computer.

Made by Max at Neuro Canvas, AI and Notion consulting. [neurocanvas.ai](https://neurocanvas.ai)`

const pad = (n: number): string => (n < 10 ? `0${n}` : `${n}`)

const dayOf = (ms: number): string => {
  const d = new Date(ms)

  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const isFocus = (v: unknown): v is Focus =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Focus).text === 'string' &&
  typeof (v as Focus).day === 'string'

const isWait = (v: unknown): v is Wait =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Wait).day === 'string' &&
  typeof (v as Wait).waitS === 'number' &&
  typeof (v as Wait).backS === 'number'

const median = (values: number[]): number => {
  if (values.length === 0) {
    return 0
  }

  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)

  return sorted.length % 2 === 1
    ? sorted[mid]!
    : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
}

const duration = (s: number): string =>
  s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${pad(s % 60)} s`

// Changes the cards and keeps them past the session.
const saveCards = async (
  $: EngineInterface,
  change: (list: Card[]) => Card[],
): Promise<void> => {
  const list = change(await read($, cards))
  await update($, cards, () => list)
  await $.store.set('cards', list)
}

const openPane = async ($: EngineInterface, which: Tab): Promise<void> => {
  await update($, tab, () => which)

  // Never fail silently: say why the pane did not show.
  try {
    // A pane that is still open somewhere out of sight would only be
    // retitled by a new open, so close it first and open it afresh.
    const isOpen = (await $.ui.panes()).some(pane => pane.id === ABOUT)

    if (isOpen) await $.ui.close({ id: ABOUT })

    const opened = await $.ui.open({ id: ABOUT, title: 'Seconds' })

    if (!opened.isPlaced) {
      await $.ui.toast(`Seconds: settings could not be shown (${opened.reason})`)
    }
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error)
    await $.ui.toast(`Seconds: settings could not open (${why})`)
  }
}

const setFocus = async ($: EngineInterface, text: string): Promise<void> => {
  const next: Focus = { text, day: dayOf(await $.clock.now()) }
  await $.store.set('focus', next)
  await update($, focus, () => next)
}

export const register: Register = on => {

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'direction',
      description: 'Seconds: choose what gets your attention',
      argumentHint: '<one sentence>',
    })
    await $.command.register({
      name: 'seconds',
      description:
        'Seconds: see how quickly you come back after waiting; "settings" opens your cards, "about" the guide',
      argumentHint: '[settings | about]',
    })

    const stored = await $.store.get('focus')
    await update($, focus, () => (isFocus(stored) ? stored : null))

    const storedCards = await $.store.get('cards')

    if (Array.isArray(storedCards)) {
      const list = storedCards.filter(isCard)
      await update($, cards, () => list)
    }

    // New here: open the guide once, by itself.
    if (!isFocus(stored) && (await $.store.get('introSeen')) !== true) {
      await $.store.set('introSeen', true)
      void openPane($, 'guide')
    }
    const storedCard = await $.store.get('card')
    await update($, card, () =>
      typeof storedCard === 'number' ? storedCard : 0,
    )

    return next(e)
  })

  on('command.run', { command: 'direction' }, async ($, e) => {
    const text = e.args.trim()

    if (text === '') {
      const now = await read($, focus)

      return {
        text:
          now === null
            ? 'What do you want to give your attention to? Type /direction and one sentence.'
            : `Your focus (set ${now.day}): ${now.text}`,
      }
    }

    await setFocus($, text)

    return { text: `Your focus: ${text}` }
  })

  on('command.run', { command: 'seconds' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === 'about' || arg === 'cards' || arg === 'settings') {
      await openPane($, arg === 'about' ? 'guide' : 'cards')

      return { text: 'Seconds pane opened.' }
    }

    const raw = await $.store.get('log')
    const log = Array.isArray(raw) ? raw.filter(isWait) : []
    const long = log.filter(w => w.waitS >= LONG_WAIT_S)

    if (long.length === 0) {
      return {
        text: `Seconds: no waits of ${LONG_WAIT_S} s or longer measured yet.`,
      }
    }

    const days = [...new Set(long.map(w => w.day))].slice(-7)
    const lines = days.map(day => {
      const ofDay = long.filter(w => w.day === day)
      const back = median(ofDay.map(w => w.backS))
      const lost = ofDay.reduce((sum, w) => sum + w.backS, 0)

      return `${day}  waited ${ofDay.length} times, back after ${duration(back)} (median), ${duration(lost)} away in total`
    })

    return {
      text: [
        `Seconds: waits of ${LONG_WAIT_S} s or longer, last ${days.length} days`,
        ...lines,
      ].join('\n'),
    }
  })

  // Back at the prompt: measure how long the answer had been waiting.
  on('prompt.submit', async ($, e, next) => {
    // Measuring must never hold up the prompt.
    try {
      const pending = await $.store.get('pending')

      if (
        typeof pending === 'object' &&
        pending !== null &&
        typeof (pending as { doneAt?: unknown }).doneAt === 'number' &&
        typeof (pending as { waitS?: unknown }).waitS === 'number'
      ) {
        const { doneAt, waitS } = pending as { doneAt: number; waitS: number }
        const now = await $.clock.now()
        const raw = await $.store.get('log')
        const log = Array.isArray(raw) ? raw.filter(isWait) : []
        const wait: Wait = {
          day: dayOf(doneAt),
          waitS,
          backS: Math.max(0, Math.round((now - doneAt) / 1000)),
        }
        await $.store.set('log', [...log, wait].slice(-MAX_LOG))
        await $.store.delete('pending')
      }

      // Each message brings the next card.
      const shown = await read($, card)
      const following = (shown + 1) % 100000
      await update($, card, () => following)
      await $.store.set('card', following)
    } catch {
      // nothing: the prompt simply goes on
    }

    return next(e)
  })

  // Answer ready: remember the moment and call back after a long wait.
  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) {
      return next(e)
    }

    const waitS = Math.round(e.durationMs / 1000)
    await $.store.set('pending', { doneAt: await $.clock.now(), waitS })

    if (waitS >= LONG_WAIT_S && !e.isAborted) {
      const now = await read($, focus)
      const text =
        now !== null
          ? `Ready. Back to: ${now.text}`
          : 'Ready. What do you want to give your attention to?'
      const sent = await $.ui
        .notify(text, { title: 'Seconds' })
        .catch(() => ({ isSent: false as const }))

      if (!sent.isSent) {
        $.ui.toast(text)
      }
    }

    return next(e)
  })

  // The card: a small band above the prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }

    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const now = await read($, focus)
    const current = now
    const turn = await read($, card)
    // Behind the slogan: the card whose turn it is, if any card is on.
    const active = (await read($, cards)).filter(one => one.isOn)
    const line = active[turn % Math.max(1, active.length)]?.text

    // The header: the name in Claude's orange, with the promise behind it.
    // A heading: larger where the surface can, with a rule under it.
    // Every row is sized to the room there is: a row that does not fit on
    // one line is stacked instead of squeezed.
    const columns = Math.max(8, Math.min(e.props.bodyColumns, 240))
    const name = `Seconds · ${SLOGAN}`
    const isCardBeside =
      line !== undefined && name.length + 3 + line.length + 6 <= columns
    const isSloganBeside = name.length + 4 <= columns

    const header = (
      <Box flexDirection="column">
        <Box>
          <Text bold size="heading" color="claude" wrap="truncate">
            Seconds
          </Text>
          {isSloganBeside && (
            <Text dimColor wrap="truncate">
              {' '}
              · {SLOGAN}
            </Text>
          )}
          {isCardBeside && <Text dimColor> | </Text>}
          {isCardBeside && (
            <Text italic wrap="truncate">
              {line}
            </Text>
          )}
        </Box>
        {!isSloganBeside && <Text dimColor>{SLOGAN}</Text>}
        {line !== undefined && !isCardBeside && <Text italic>{line}</Text>}
        <Text color="claude" dimColor wrap="truncate">
          {'─'.repeat(columns)}
        </Text>
      </Box>
    )

    if (await read($, isEditing)) {
      return (
        <Box flexDirection="column">
          {header}
          <Input
            key="focus"
            label="Your focus:"
            placeholder="What do you want to give your attention to?"
            value={current?.text ?? ''}
            submitLabel="Save"
            autoFocus
            onSubmit={async value => {
              const text = value.trim()

              if (text !== '') {
                await setFocus($, text)
              }

              await update($, isEditing, () => false)
            }}
          />
          <Box flexDirection="column" marginTop={1}>
            <Text dimColor>
              Write a direction, not a task: "Build a calm business that runs
              without me"
            </Text>
            <Text dimColor>
              Or who you want to be: "Someone who finishes what they start"
            </Text>
            <Text dimColor>Keep it to one sentence, in your own words.</Text>
          </Box>
          <Box justifyContent="flex-end">
            <Button
              key="cancel"
              label="cancel"
              plain
              dimColor
              onPress={() => update($, isEditing, () => false)}
            />
          </Box>
        </Box>
      )
    }

    // Your own words on the left, their small control at the far right.
    const focusText =
      current === null
        ? 'What do you want to give your attention to?'
        : current.text
    const editLabel = current === null ? 'set your focus' : 'change your focus'
    const controls = (
      <Box gap={2} flexShrink={0}>
        <Button
          key="edit"
          label={editLabel}
          plain
          dimColor
          onPress={() => update($, isEditing, () => true)}
        />
        <Button
          key="settings"
          label="settings"
          plain
          dimColor
          onPress={() => openPane($, 'cards')}
        />
      </Box>
    )
    const isFocusBeside =
      focusText.length + editLabel.length + 'settings'.length + 8 <= columns
    const focusRow = isFocusBeside ? (
      <Box justifyContent="space-between" width="100%">
        <Text bold={current !== null}>{focusText}</Text>
        {controls}
      </Box>
    ) : (
      <Box flexDirection="column" width="100%">
        <Text bold={current !== null}>{focusText}</Text>
        <Box justifyContent="flex-end">{controls}</Box>
      </Box>
    )

    return (
      <Box flexDirection="column">
        {header}
        {focusRow}
      </Box>
    )
  })

  // The pane beside the chat: the guide, and your own cards.
  on('ui.render', { component: 'Pane', requestId: ABOUT }, async ($, e) => {
    const { Box, Button, Input, Markdown, Text } = $.ui.resolve(e)
    const which = await read($, tab)

    const top = (
      <Box flexDirection="column">
        <Text bold size="title" color="claude">
          Seconds
        </Text>
        <Text dimColor>{SLOGAN}</Text>
        <Box gap={2} marginTop={1}>
          <Button
            key="tab-guide"
            label="Guide"
            variant={which === 'guide' ? 'primary' : 'secondary'}
            onPress={() => update($, tab, () => 'guide' as Tab)}
          />
          <Button
            key="tab-cards"
            label="Your cards"
            variant={which === 'cards' ? 'primary' : 'secondary'}
            onPress={() => update($, tab, () => 'cards' as Tab)}
          />
        </Box>
      </Box>
    )

    if (which === 'guide') {
      return (
        <Box flexDirection="column" paddingX={1}>
          {top}
          <Box marginTop={1}>
            <Markdown key="guide" text={GUIDE} />
          </Box>
        </Box>
      )
    }

    const list = await read($, cards)
    const editing = await read($, editingCard)
    const onCount = list.filter(one => one.isOn).length

    return (
      <Box flexDirection="column" paddingX={1}>
        {top}
        <Box marginTop={1}>
          <Text dimColor>
            {onCount} of {list.length} cards are on. A card that is on takes its
            turn behind the slogan above the prompt, a new one with every message.
          </Text>
        </Box>
        <Box flexDirection="column" marginTop={1} gap={1}>
          {list.map(one =>
            editing === one.id ? (
              <Input
                key={`edit-${one.id}`}
                label="Card:"
                value={one.text}
                submitLabel="Save"
                autoFocus
                onSubmit={async value => {
                  const text = value.trim()

                  if (text !== '') {
                    await saveCards($, all =>
                      all.map(c => (c.id === one.id ? { ...c, text } : c)),
                    )
                  }

                  await update($, editingCard, () => null)
                }}
              />
            ) : (
              <Box flexDirection="column">
                <Text dimColor={!one.isOn} italic>
                  {one.text}
                </Text>
                <Box gap={2}>
                  <Button
                    key={`toggle-${one.id}`}
                    label={one.isOn ? 'on' : 'off'}
                    plain
                    dimColor={!one.isOn}
                    onPress={() =>
                      saveCards($, all =>
                        all.map(c =>
                          c.id === one.id ? { ...c, isOn: !c.isOn } : c,
                        ),
                      )
                    }
                  />
                  <Button
                    key={`edit-btn-${one.id}`}
                    label="edit"
                    plain
                    dimColor
                    onPress={() => update($, editingCard, () => one.id)}
                  />
                  <Button
                    key={`remove-${one.id}`}
                    label="remove"
                    plain
                    dimColor
                    onPress={() =>
                      saveCards($, all => all.filter(c => c.id !== one.id))
                    }
                  />
                </Box>
              </Box>
            ),
          )}
        </Box>
        <Box marginTop={1}>
          <Input
            key={`new-${list.length}`}
            label="Add a card:"
            placeholder="A question or reminder in your own words"
            submitLabel="Add"
            onSubmit={async value => {
              const text = value.trim()

              if (text !== '') {
                const id = `c${await $.clock.now()}`
                await saveCards($, all => [...all, { id, text, isOn: true }])
              }
            }}
          />
        </Box>
        <Box marginTop={1}>
          <Button
            key="reset-cards"
            label="Bring back the built-in cards"
            plain
            dimColor
            onPress={() =>
              saveCards($, all => [
                ...DEFAULT_CARDS.filter(d => !all.some(c => c.id === d.id)),
                ...all,
              ])
            }
          />
        </Box>
      </Box>
    )
  })
}
