import { describe, expect, mock, test as baseTest } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { helperFloor, namedEffort, hotVisible, looksLikeRedo, REDO_STAY_PROMPTS, routeWorth, tipped, bounded, handoffEvidence, parseHandoffAnswer, parseVerdict, capped, resetLabel, HANDOFF_PROMPT, handoffMessage, withAttachments, endsOnQuestion, keepsEffort, benchGrade, benchReport, contextFrom, readConfig, asSpent, cacheColor, cacheLabel, cacheClock, cacheSafe, cacheTtlOf, mostlyCached, isFollowUp, savedText, forkOutcome, cartaoDoPainel, passoDoGuia, setupNext, setupBack, setupCounter, dashboardLines, flashColor, handoffGlowStep, weighted, handoffLook, isNewer, latestRelease, updateSnoozed, updateFailure, claudeCandidates, noClaudeHint, compactTranscript, judgeGlowSvg, judgeGlowAt, judgeBrightnessAt, JUDGE_RISE_MS, JUDGE_FADE_MS, JUDGE_STEP_MS, JUDGE_PIECE_MS } from '../hooks/register'
import { ART_COLUMNS, artFrame, artPixel, MOVING } from '../hooks/art'
import { isLight, lightHex, lightProps, setLight, setTheme, themedEls, themedSvg, tint, tintHex } from '../hooks/theme'
import { importsOf, moduleLinks, moduleOf, relPath, relPathIn, withTouch } from '../hooks/agents'
import { afterPrompt, currentStep, phaseAtTurnEnd, progressShare, progressShows, progressTitle, soundArgv, stepNumber, stepsFromTodos, withTaskCreated, withTaskUpdated } from '../hooks/progress'
import { BARRA_IPM, BARRAS } from '../hooks/barra-ipm'


// Most tests below were written for the footer's buttons: they run in the minimal look unless they name another.
// The dashboard's own tests pass { layout: 'default' }.
type Opts = Parameters<typeof baseTest>[1]
const minimal = (o?: Record<string, unknown>) => ({ ...(o ?? {}), options: { layout: 'minimal', ...((o?.options as object) ?? {}) } })
const runTest = ((name: string, a: unknown, b?: unknown) =>
  b === undefined
    ? baseTest(name, minimal() as Opts, a as never)
    : baseTest(name, minimal(a as Record<string, unknown>) as Opts, b as never)) as typeof baseTest
const test = Object.assign(runTest, {
  // The Claude Code test collector has no skip API. Keep these cases without registering them.
  skip: (() => {}) as typeof baseTest,
})

const BAND = {
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const comando = { command: 'esforco', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const
const settle = () => new Promise(resolve => setTimeout(resolve, 30))

const USAGE = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

/** Haiku as the judge answers this reply, and counts how often it was asked. */
function judgeSays(on: On, text: string) {
  const asked: string[] = []
  on('model.complete', (_$, e) => {
    asked.push(e.prompt)
    return { value: { isAnswered: true as const, text, usage: USAGE } }
  })
  return asked
}

/** What sits beneath the plugins in a session: the prompt goes through, the status line takes text. */
function engine(on: On, env: Record<string, string> = {}, sessionModel = 'claude-opus-5-6', said: { role: string; text: string }[] = [], store: Record<string, unknown> = {}) {
  mock.store(on, store)
  mock.env(on, { IPM_EFFORT_MODEL_UI: '1', ...env })
  on('prompt.submit', (_$, e) => ({ text: e.text }))
  on('ui.status', () => ({ value: undefined }))
  on('session.messages', () => ({ value: said }) as never)
  on('session.model', () => ({ value: sessionModel }))
  on('command.list', () => ({ value: [{ name: 'model' }, { name: 'effort' }, { name: 'session-handoff', source: 'user' }] as never }))
}

/** Records the slash commands the mod runs, as the person's own /model and /effort. */
function recordCommands(on: On) {
  const ran: string[] = []
  on('command.run', (_$, e) => {
    ran.push(`/${e.command} ${e.args}`)
    return { text: 'ok' }
  })
  return ran
}

/** Records the model and effort each main-conversation request was sent with. */
function recordSteps(on: On) {
  const sent: { model: string; effort: unknown }[] = []
  on('turn.step', async function* (_$, e) {
    sent.push({ model: e.model, effort: e.effort })
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  return sent
}

/** One main-loop request, the engine sending `effort` as its own setting (high unless /effort set another). */
async function step($: Engine, effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max' = 'high') {
  const stream = $.turn.step({ turnId: 't1', index: 0, model: 'claude-opus-5-6', effort, messageCount: 1 })
  for await (const _ of stream) {
    // drain
  }
}

/** The desktop footer: one Auto button, and the effort in use beside it. */
const FOOTER = { plugin: 'ipm-esforco', surface: 'desktop', component: 'SessionMode', props: { modes: [] } } as never

/** The band above the prompt on desktop: it draws nothing (only the terminal has rows there). */
const DESK_BAND = { plugin: 'ipm-esforco', surface: 'desktop', ...BAND } as never

/** What a mounted tree draws, as text: its elements, props and strings. */
/**
 * Nothing shows above the prompt on desktop. The test host either refuses the mount (nothing drawn) or hands back
 * its own placeholder node, `{"type":"engine"}`; neither is drawn by the plugin.
 */
async function noBand($: Engine, at: never) {
  const ui = await $.ui.mount(at).then(m => m, () => undefined)
  if (!ui) return
  expect(await ui.drawn()).toEqual({ type: 'engine', ref: expect.any(Number) })
  await ui.unmount()
}

async function drawn(ui: { drawn: () => Promise<unknown> }): Promise<string> {
  return JSON.stringify(await ui.drawn())
}

/**
 * The band's buttons take clicks: the app draws anything in the flow under an absolutely placed art layer, so the
 * layer holding them must itself be absolute and come after the art.
 */
async function clickable(ui: { drawn: () => Promise<unknown> }, layer: string) {
  const find = (node: unknown): Record<string, unknown> | undefined => {
    if (!node || typeof node !== 'object') return undefined
    const n = node as Record<string, unknown>
    const props = (n.props ?? {}) as Record<string, unknown>
    if (n.key === layer || props.key === layer) return n
    for (const value of Object.values(n)) {
      const hit = Array.isArray(value) ? value.map(find).find(Boolean) : find(value)
      if (hit) return hit
    }
    return undefined
  }
  const node = find(await ui.drawn())
  expect(node).toBeDefined()
  const props = ((node as Record<string, unknown>).props ?? node) as Record<string, unknown>
  expect(props.position).toBe('absolute')
}

describe('auto', () => {
  test('with the cheaper model off, effort follows the judge and the model stays the one in use', { options: { modelAuto: 'off' } } as never, async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"haiku","effort":"low","why":"simple question"}')
    const sent = recordSteps(on)

    await $.prompt.submit({ text: 'vad heter mappen?', wait: false, origin: { kind: 'composer' } })
    await step($)

    expect(sent[0]).toEqual({ model: 'claude-opus-5-6', effort: 'low' })
  })

  test('Auto switched off: the app effort goes out, not the pick the judge made while Auto was on', async ($, on) => {
    engine(on)
    on('model.complete', () => ({ value: { isAnswered: true as const, text: '{"model":"opus","effort":"low","why":"tiny"}', usage: USAGE } }))
    const sent = recordSteps(on)
    await $.prompt.submit({ text: 'rename this one variable for me', wait: false, origin: { kind: 'composer' } })
    await step($, 'xhigh')
    expect(sent[0].effort).toBe('low')
    // Auto off, the app still on Extra (no change the mod could see): Extra goes out, not the judge's old low.
    await $.command.run({ command: 'esforco', args: 'auto' })
    await step($, 'xhigh')
    expect(sent[1].effort).toBe('xhigh')
    await $.prompt.submit({ text: 'now plan the whole architecture', wait: false, origin: { kind: 'composer' } })
    await step($, 'xhigh')
    expect(sent[2].effort).toBe('xhigh')
  })

  test('routeWorth: a switch to a cold model pays only when it still comes out cheaper', () => {
    const big = 100_000
    // Opus chat, cache warm: a cold Sonnet writes the whole chat and costs more; a warm Sonnet is far cheaper.
    expect(routeWorth('sonnet', 'opus', big, { to: false, inUse: true })).toBe(false)
    expect(routeWorth('sonnet', 'opus', big, { to: true, inUse: true })).toBe(true)
    // A cold Haiku writes the whole chat (a third of the price, 1.25 times) against a warm Opus read (twice the price, a tenth): still more.
    expect(routeWorth('haiku', 'opus', big, { to: false, inUse: true })).toBe(false)
    expect(routeWorth('haiku', 'opus', big, { to: true, inUse: true })).toBe(true)
    // The chat's own cache gone cold: staying would write it all again on Opus, so Sonnet wins even cold.
    expect(routeWorth('sonnet', 'opus', big, { to: false, inUse: false })).toBe(true)
    // No context size known: route as before.
    expect(routeWorth('sonnet', 'opus', 0, { to: false, inUse: true })).toBe(true)
  })

  test('a prompt the judge calls simple runs on Haiku 5.5; the next hard one is back on the chat model', { options: { modelAuto: 'on' } } as never, async ($, on) => {
    engine(on)
    let verdict = '{"model":"haiku","effort":"low","why":"simple question"}'
    on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: USAGE } }))
    const sent = recordSteps(on)
    await $.prompt.submit({ text: 'vad heter mappen?', wait: false, origin: { kind: 'composer' } })
    await step($)
    expect(sent[0]).toEqual({ model: 'claude-haiku-5-5', effort: 'low' })
    verdict = '{"model":"opus","effort":"high","why":"big refactor"}'
    await $.prompt.submit({ text: 'refactor the whole auth layer', wait: false, origin: { kind: 'composer' } })
    await step($)
    expect(sent[1]).toEqual({ model: 'claude-opus-5-6', effort: 'high' })
  })

  test('a typed skill is judged like a prompt (told what it is); the app\'s own commands are not', { options: { modelAuto: 'on' } } as never, async ($, on) => {
    engine(on)
    const asked: string[] = []
    on('model.complete', (_$, e) => {
      asked.push(String((e as { prompt?: string }).prompt ?? ''))
      return { value: { isAnswered: true as const, text: '{"model":"haiku","effort":"low","why":"small task"}', usage: USAGE } }
    })
    const sent = recordSteps(on)
    // /session-handoff is a user skill (see engine's command list): judged, even though it is short enough to look like a follow-up.
    await $.prompt.submit({ text: '/session-handoff', wait: false, origin: { kind: 'composer' } })
    await step($)
    expect(asked.length).toBe(1)
    expect(asked[0]).toContain('slash command that runs a skill')
    expect(sent[0].model).toBe('claude-haiku-5-5')
    // /model is the app's own: never judged.
    await $.prompt.submit({ text: '/model', wait: false, origin: { kind: 'composer' } })
    expect(asked.length).toBe(1)
  })

  test('the judge never moves a prompt to a dearer model than the chat model, nor to Fable', async ($, on) => {
    engine(on, {}, 'claude-sonnet-5-6')
    judgeSays(on, '{"model":"opus","effort":"high","why":"hard"}')
    const sent = recordSteps(on)
    await $.prompt.submit({ text: 'debug this race condition', wait: false, origin: { kind: 'composer' } })
    for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'claude-sonnet-5-6', effort: 'high', messageCount: 1 })) {
      // drain
    }
    expect(sent[0].model).toBe('claude-sonnet-5-6')
  })

  test('a reply that is not a verdict leaves the session as it is', async ($, on) => {
    engine(on)
    judgeSays(on, 'I think sonnet')
    const sent = recordSteps(on)

    await $.prompt.submit({ text: 'fixa buggen', wait: false, origin: { kind: 'composer' } })
    await step($)

    expect(sent[0]).toEqual({ model: 'claude-opus-5-6', effort: 'high' })
  })



  test('slash commands are not judged', async ($, on) => {
    engine(on)
    const asked = judgeSays(on, '{"model":"opus","effort":"max","why":"x"}')

    await $.prompt.submit({ text: '/clear', wait: false, origin: { kind: 'composer' } })

    expect(asked.length).toBe(0)
  })
})

describe('manual effort', () => {
  test("the app's own Effort control wins over Auto and turns it off", async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"opus","effort":"high","why":"hard"}')
    const sent = recordSteps(on)
    const drain = async (index: number, effort: 'low' | 'medium' | 'high') => {
      for await (const _ of $.turn.step({ turnId: 't1', index, model: 'claude-opus-5-6', effort, messageCount: 1 })) {
        // drain
      }
    }

    await $.prompt.submit({ text: 'hard task', wait: false, origin: { kind: 'composer' } })
    await drain(0, 'medium')
    expect(sent[0].effort).toBe('high')

    // The person picks Low in the app between two requests.
    await drain(1, 'low')
    expect(sent[1].effort).toBe('low')
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    expect((await ui.find({ key: 'auto' }))?.text).toContain('Auto desligado')
    await ui.unmount()

    await drain(2, 'low')
    expect(sent[2].effort).toBe('low')
  })
})

describe('model in use', () => {
  // fork pt: hooks classic.* removidos
  test.skip('a switch in the app moves the band, and effort applies to the new model at once', { options: { modelAuto: 'off' } } as never, async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"haiku","effort":"low","why":"kort"}')
    const sent = recordSteps(on)
    mock.clock(on)
    on('classic.PostModelSwitch', () => ({}) as never)
    const switchTo = (from: string, to: string) =>
      $.classic.PostModelSwitch({ from_model: from, to_model: to, requested_model: null, source: 'picker', context_tokens: 0 } as never)

    await switchTo('claude-opus-5-6', 'claude-haiku-5-5')
    await $.prompt.submit({ text: 'ok', wait: false, origin: { kind: 'composer' } })
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await ui.redraw()
    expect((await ui.find({ key: 'm-haiku' }))?.text).toContain('Haiku')

    // The person picks Opus in the app.
    await switchTo('claude-haiku-5-5', 'claude-opus-5-6')
    await ui.redraw()
    expect((await ui.find({ key: 'm-opus' }))?.text).toContain('Opus')

    await step($, 'medium')
    expect(sent[0]).toEqual({ model: 'claude-opus-5-6', effort: 'low' })
    await ui.unmount()
  })
})

describe('two autos', () => {
  test('Auto for model starts off: effort follows the judge and no model is suggested', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"sonnet","effort":"low","why":"simple"}')
    const ran = recordCommands(on)
    const sent = recordSteps(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    expect((await ui.find({ key: 'auto' }))?.text).toContain('Auto ligado')
    expect((await ui.find({ key: 'auto-model' }))?.text).toContain('Auto desligado')

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    await ui.redraw()
    expect(await ui.find({ key: 'accept' })).toBeUndefined()

    await step($, 'medium')
    expect(sent[0].effort).toBe('low')
    expect(ran).toEqual([])
    await ui.unmount()
  })

  test('Auto for effort off: the judge may still suggest a model, effort is left alone', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"haiku","effort":"low","why":"simple"}')
    const ran = recordCommands(on)
    const mocked = mock.clock(on)
    on('turn.complete', () => ({ text: '' }))
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await ui.press({ key: 'auto' })
    await ui.press({ key: 'auto-model' })

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    await ui.redraw()
    expect(await ui.find({ key: 'accept' })).toBeDefined()

    await $.turn.complete({ turnId: 't1', answer: '', durationMs: 1, isAborted: false, reason: 'completed' } as never)
    await mocked.advance(10)
    expect(ran).toEqual([])
    await ui.unmount()
  })
})

describe('typed commands', () => {
  const box = (on: On, draft: string) => {
    const filled: string[] = []
    on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }) as never)
    on('prompt.fill', (_$, e) => {
      filled.push(e.text)
      return { isFilled: true } as never
    })
    return filled
  }

  test('a model click types /model into an empty box for you to send', async ($, on) => {
    engine(on)
    const filled = box(on, '')
    const ran = recordCommands(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })

    await ui.press({ key: 'm-haiku' })

    expect(filled).toEqual(['/model haiku'])
    expect(ran).toEqual([])
    await ui.unmount()
  })

  test('with a draft in the box nothing is overwritten and the mod runs the model switch itself', async ($, on) => {
    engine(on)
    const filled = box(on, 'ett halvskrivet meddelande')
    const ran = recordCommands(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })

    await ui.press({ key: 'm-haiku' })

    expect(filled).toEqual([])
    expect(ran).toEqual(['/model haiku'])
    await ui.unmount()
  })

  test('an effort click sets the effort at once and also types /effort for the app', async ($, on) => {
    engine(on)
    const filled = box(on, '')
    const sent = recordSteps(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })

    await ui.press({ key: 'e-high' })
    await step($, 'medium')

    expect(filled).toEqual(['/effort high'])
    expect(sent[0].effort).toBe('high')
    await ui.unmount()
  })
})

describe('footer text', () => {
  const PURPLE = '#a79cf7'
  const auto = async ($: Engine) => String((await $.command.run({ command: 'esforco', args: 'auto' })).text)
  const saving = (on: On, outputTokens: number) =>
    on('turn.step', async function* (_$, e) {
      return {
        turnId: e.turnId,
        index: e.index,
        answer: '',
        toolUses: [],
        stopReason: 'end_turn',
        usage: { ...USAGE, output_tokens: outputTokens, model: 'claude-opus-5-6' },
      } as never
    })
  const asked = async ($: Engine) => String((await $.command.run({ command: 'esforco', args: 'stats' })).text)

  test('the footer is purple text and one small button; no box, nothing lit', { options: { theme: 'violet' } } as never, async ($, on) => {
    engine(on)
    const footer = await $.ui.mount(FOOTER)
    const text = await drawn(footer)
    expect(text).toContain(`"color":"${PURPLE}"`)
    expect(text).toContain('"children":[" Auto "]')
    // Auto, perfil, configurações e handoff.
    expect(await footer.find({ key: 'footer-perfil' })).toBeDefined()
    expect(text.match(/"type":"Button"/g)?.length).toBe(4)
    expect(text).toContain('"label":" ⏻ "')
    // No frame of its own (it drew wide and cut off): plain, with the same grey box as the level on hover.
    expect(text).toContain('"plain":true')
    expect(text).toContain('"hover":{"scope":"power","backgroundColor":"#2b2b2f"}')
    expect(text).not.toContain('"variant":"primary"')
    expect(text).not.toContain('borderStyle')
    // Hovering the level puts a grey box behind it.
    expect(text).toContain('"hover":{"scope":"effort","backgroundColor":"#2b2b2f"}')
    // No background at rest: the only ones are in the hover styles and the hidden hover cards (display none).
    expect(text.replaceAll('"backgroundColor":"#2b2b2f"}', '').replaceAll('"backgroundColor":"#221c3a"', '')).not.toContain('backgroundColor')
    await footer.unmount()
  })

  test('with Auto on it is the effort in use, in purple', { options: { theme: 'violet' } } as never, async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"sonnet","effort":"high","why":"hard"}')
    const footer = await $.ui.mount(FOOTER)
    await $.prompt.submit({ text: 'hard task', wait: false, origin: { kind: 'composer' } })
    const text = await drawn(footer)
    expect(text).toContain('"children":[" High "]')
    expect(text).toContain(`"color":"${PURPLE}"`)
    await footer.unmount()
  })

  test('the small button switches Auto off ("Off", dim, not purple) and on again', { options: { theme: 'violet' } } as never, async ($, on) => {
    engine(on)
    const asked = judgeSays(on, '{"model":"sonnet","effort":"high","why":"hard"}')
    const footer = await $.ui.mount(FOOTER)
    await $.prompt.submit({ text: 'hard task', wait: false, origin: { kind: 'composer' } })
    expect(await drawn(footer)).toContain('"children":[" High "]')

    await footer.press({ key: 'auto' })
    const off = await drawn(footer)
    expect(off).toContain('"children":[" Desligado "]')
    expect(off).not.toContain(`"color":"${PURPLE}"`)
    await $.prompt.submit({ text: 'en till', wait: false, origin: { kind: 'composer' } })
    expect(asked.length).toBe(1)

    await footer.press({ key: 'auto' })
    expect(await drawn(footer)).toContain(`"color":"${PURPLE}"`)

    // The command does the same.
    expect(await auto($)).toContain('Auto desligado')
    expect(await drawn(footer)).toContain('"children":[" Desligado "]')
    await footer.unmount()
  })

  test("the app's own Effort control turns Auto off and the footer says Off", async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"sonnet","effort":"high","why":"hard"}')
    recordSteps(on)
    const footer = await $.ui.mount(FOOTER)
    await $.prompt.submit({ text: 'hard task', wait: false, origin: { kind: 'composer' } })
    await step($, 'medium')
    expect(await drawn(footer)).toContain(`"color":"#ff8a3d"`)

    // The person picks another effort in the app between two requests.
    await step($, 'low')
    expect(await drawn(footer)).toContain('"children":[" Desligado "]')
    await footer.unmount()
  })

  test('on Haiku there is no effort to name', async ($, on) => {
    engine(on, {}, 'claude-haiku-5-5')
    judgeSays(on, '{"model":"haiku","effort":"low","why":"simple"}')
    mock.clock(on)
    on('classic.PostModelSwitch', () => ({}) as never)
    const footer = await $.ui.mount(FOOTER)
    await $.classic.PostModelSwitch({
      from_model: 'claude-opus-5-6',
      to_model: 'claude-haiku-5-5',
      requested_model: 'haiku',
      source: 'picker',
      context_tokens: 0,
    } as never)
    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    expect(await drawn(footer)).not.toContain('Low')
    await footer.unmount()
  })

  test('the judge is told that scope counts: a short message can be a big task', async ($, on) => {
    engine(on)
    let system = ''
    on('model.complete', (_$, e) => {
      system = String(e.system)
      return { value: { isAnswered: true as const, text: '{"model":"opus","effort":"high","why":"stor uppgift"}', usage: USAGE } } as never
    })
    await $.prompt.submit({ text: 'go through my whole google drive and clean it up', wait: false, origin: { kind: 'composer' } })
    expect(system).toContain('SCOPE')
    expect(system).toContain('whole drive')
    expect(system).toContain('never low')
  })

  test('a thinking state while the judge decides', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    // The judge takes half a second to answer.
    on('model.complete', async () => {
      await mocked.sleep(500)
      return { value: { isAnswered: true as const, text: '{"model":"sonnet","effort":"high","why":"x"}', usage: USAGE } } as never
    })
    const footer = await $.ui.mount(FOOTER)
    expect(await drawn(footer)).not.toContain('Deciding')

    const submitted = $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    await mocked.advance(100)
    expect(await drawn(footer)).toContain('"children":[" Decidindo… "]')

    await mocked.advance(600)
    await submitted
    expect(await drawn(footer)).not.toContain('Deciding')
    expect(await drawn(footer)).toContain('"children":[" High "]')
    await footer.unmount()
  })

  test('a switch is shown as Low → High for a moment, then only the level', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    let verdict = '{"model":"sonnet","effort":"low","why":"simple"}'
    on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: USAGE } }) as never)
    const footer = await $.ui.mount(FOOTER)

    // The first verdict has nothing to switch from.
    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    expect(await drawn(footer)).not.toContain('→')

    verdict = '{"model":"sonnet","effort":"high","why":"hard"}'
    await $.prompt.submit({ text: 'hard task across several files', wait: false, origin: { kind: 'composer' } })
    expect(await drawn(footer)).toContain('"children":[" Low → High "]')

    await mocked.advance(2600)
    const settled = await drawn(footer)
    expect(settled).not.toContain('→')
    expect(settled).toContain('"children":[" High "]')
    await footer.unmount()
  })

  test('/esforco stats reports the measured cost of every token kind, per effort, and the judge', async ($, on) => {
    engine(on)
    mock.clock(on)
    judgeSays(on, '{"model":"sonnet","effort":"low","why":"simple"}')
    on('turn.step', async function* (_$, e) {
      return {
        turnId: e.turnId,
        index: e.index,
        answer: '',
        toolUses: [],
        stopReason: 'end_turn',
        usage: { input_tokens: 100, output_tokens: 600, cache_read_input_tokens: 10000, cache_creation_input_tokens: 800, model: 'claude-opus-5-6' },
      } as never
    })
    expect(await asked($)).toContain('Ainda não há medições')

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    await step($, 'high')

    // 100 in + 800 written x1.25 + 10000 read x0.1 + 600 out x5 = 100 + 1000 + 1000 + 3000 = 5100.
    const text = await asked($)
    expect(text).toContain('Pedidos: 1, requisições: 1. Custo aproximado de 4.6k')
    expect(text).toContain('leitura de cache 11 %, gravação de cache 22 %, saída 65 %')
    expect(text).toContain('Low 1, média de 4.6k')
    expect(text).toContain('Juiz: Haiku 1')
    expect(text).not.toContain('saved about')
  })

  test('requests you steered yourself are not counted', async ($, on) => {
    engine(on)
    saving(on, 600)
    const rows = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await rows.press({ key: 'e-low' })
    await step($, 'high')
    expect(await asked($)).toContain('Ainda não há medições')
    await rows.unmount()
  })

  test('nothing is drawn above the prompt on desktop', async ($, on) => {
    engine(on)
    await noBand($, DESK_BAND)
  })

  test('a model suggestion still asks above the prompt on desktop', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"haiku","effort":"low","why":"simple"}')
    mock.clock(on)
    const rows = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await rows.press({ key: 'auto-model' })

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    const ask = await $.ui.mount(DESK_BAND)
    expect(await ask.find({ key: 'accept' })).toBeDefined()
    await ask.unmount()
    await rows.unmount()
  })

  test('the model row is paused: effort only, unless IPM_EFFORT_MODEL_UI=1', async ($, on) => {
    engine(on, { IPM_EFFORT_MODEL_UI: '0' })
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    expect(await ui.find({ key: 'e-high' })).toBeDefined()
    expect(await ui.find({ key: 'm-opus' })).toBeUndefined()
    expect(await ui.find({ key: 'auto-model' })).toBeUndefined()
    await ui.unmount()
  })
})

describe('helpers', () => {
  test('cacheSafe: effort may change on Opus and Sonnet 5.5 and 5.6 only', () => {
    expect(cacheSafe('claude-opus-5-5')).toBe(true)
    expect(cacheSafe('claude-sonnet-5-5[1m]')).toBe(true)
    expect(cacheSafe('claude-opus-5-6')).toBe(true)
    expect(cacheSafe('claude-opus-5-6[1m]')).toBe(true)
    expect(cacheSafe('claude-sonnet-5-6')).toBe(true)
    expect(cacheSafe('claude-opus-5-7')).toBe(false)
    expect(cacheSafe('claude-opus-5-60')).toBe(false)
    expect(cacheSafe('claude-fable-5-1')).toBe(false)
    expect(cacheSafe('claude-opus-4-8')).toBe(false)
    expect(cacheSafe('claude-opus-5')).toBe(false)
  })
})

describe('follow-ups', () => {
  test('isFollowUp: short go-aheads yes, real requests no', () => {
    for (const t of ['go', 'ok', ' yes ', 'ok go', 'continue']) expect(isFollowUp(t)).toBe(true)
    for (const t of ['', 'rename x to count in utils', 'go through my whole drive']) expect(isFollowUp(t)).toBe(false)
  })

  test('"go" after a judged prompt keeps its effort and asks no judge', async ($, on) => {
    engine(on)
    const asked = judgeSays(on, '{"model":"opus","effort":"high","why":"hard"}')
    const sent = recordSteps(on)
    await $.prompt.submit({ text: 'granska hela relayn', wait: false, origin: { kind: 'composer' } })
    await $.prompt.submit({ text: 'go', wait: false, origin: { kind: 'composer' } })
    await step($, 'medium')
    expect(asked.length).toBe(1)
    expect(sent[0].effort).toBe('high')
  })
})

describe('named level', () => {
  test('namedEffort: a level said with the word effort, or xhigh, counts; other senses and negations do not', () => {
    expect(namedEffort('do this with max effort please')).toBe('max')
    expect(namedEffort('Effort: high, then refactor the relay')).toBe('high')
    expect(namedEffort('run it at effort low')).toBe('low')
    expect(namedEffort('use extra high effort for this one')).toBe('xhigh')
    expect(namedEffort('xhigh, review the whole repo')).toBe('xhigh')
    expect(namedEffort('maximum effort on this bug')).toBe('max')
    expect(namedEffort('make a medium sized image')).toBeUndefined()
    expect(namedEffort('this needs a lot of effort, the bug is high up in the stack')).toBeUndefined()
    expect(namedEffort("don't use max effort for this")).toBeUndefined()
    expect(namedEffort('no need for high effort here')).toBeUndefined()
    expect(namedEffort('a high effort task: migrate everything')).toBe('high')
  })

  test('a prompt that names a level runs at it without asking the judge, past Max', { options: { effortCeiling: 'high' } } as never, async ($, on) => {
    engine(on)
    const asked = judgeSays(on, '{"model":"opus","effort":"low","why":"small"}')
    const sent = recordSteps(on)
    await $.prompt.submit({ text: 'max effort: find why the relay drops messages', wait: false, origin: { kind: 'composer' } })
    await step($, 'medium')
    expect(asked.length).toBe(0)
    expect(sent[0].effort).toBe('max')
    // The next prompt without a level goes back to the judge, within Max.
    await $.prompt.submit({ text: 'now rename the helper in utils', wait: false, origin: { kind: 'composer' } })
    await step($, 'medium')
    expect(asked.length).toBe(1)
    expect(sent[1].effort).toBe('low')
  })
})

describe('state from an older version', () => {
  test('the pre-0.2.0 tally { requests, actual, baseline } reads as an empty tally, never throws', () => {
    const old = { requests: 3, actual: 900, baseline: 1500 } as never
    expect(asSpent(old).judge).toEqual({ haiku: 0, ms: 0, tokens: 0 })
    expect(asSpent(old).byEffort).toEqual({})
    expect(() => savedText(old)).not.toThrow()
    expect(asSpent(undefined).prompts).toBe(0)
  })
})

describe('cache countdown', () => {
  const answer = (on: On, cacheCreation?: Record<string, number>) =>
    on('turn.step', async function* (_$, e) {
      return {
        turnId: e.turnId,
        index: e.index,
        answer: '',
        toolUses: [],
        stopReason: 'end_turn',
        usage: { ...USAGE, ...(cacheCreation ? { cache_creation: cacheCreation } : {}) },
      } as never
    })
  // The countdown's timer starts with the session, as in the app.
  const start = async ($: Engine, on: On) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
  }
  const shows = (text: string) => `"children":["${text}"]`

  test('cacheTtlOf and cacheLabel', () => {
    expect(cacheTtlOf({ cache_creation: { ephemeral_1h_input_tokens: 900, ephemeral_5m_input_tokens: 0 } })).toBe('1h')
    expect(cacheTtlOf({ cache_creation: { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 10 } })).toBe('5m')
    expect(cacheTtlOf({ input_tokens: 1 })).toBeUndefined()
    expect(cacheLabel(60)).toBe('59m')
    expect(cacheClock(3_521_000)).toBe('58:41')
    expect(cacheClock(59_400)).toBe('1:00')
    expect(cacheClock(5_000)).toBe('0:05')
    expect(cacheClock(0)).toBe('❄ Frio')
    expect(cacheLabel(1)).toBe('<1m')
    expect(cacheLabel(0)).toBe('❄ Frio')
    expect(cacheColor(60)).toBeUndefined()
    expect(cacheColor(22)).toBeUndefined()
    expect(cacheColor(21)).toBe('#e0a33a')
    expect(cacheColor(7)).toBe('#e0a33a')
    expect(cacheColor(6)).toBe('#e5534b')
    expect(cacheColor(1)).toBe('#e5534b')
    expect(cacheColor(0)).toBe('#7cc4ff')
    expect(mostlyCached({ input_tokens: 90000, cache_read_input_tokens: 10 })).toBe(false)
  })

  test('nothing before the first response; then it counts down with no further response, turns amber, goes cold', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    answer(on, { ephemeral_1h_input_tokens: 500, ephemeral_5m_input_tokens: 0 })
    await start($, on)
    const footer = await $.ui.mount(FOOTER)
    expect(await drawn(footer)).not.toContain('Frio')

    await step($)
    expect(await drawn(footer)).toContain(shows('59m'))

    // No request in between: the session's own timer moves it.
    await mocked.advance(30 * 60_000)
    expect(await drawn(footer)).toContain(shows('29m'))

    expect(await drawn(footer)).not.toContain('"color":"#e')
    await mocked.advance(10 * 60_000)
    expect(await drawn(footer)).toContain(shows('19m'))
    expect(await drawn(footer)).toContain('"color":"#e0a33a"')
    await mocked.advance(16 * 60_000)
    const late = await drawn(footer)
    expect(late).toContain(shows('3m'))
    expect(late).toContain('"color":"#e5534b"')

    await mocked.advance(5 * 60_000)
    expect(await drawn(footer)).toContain(shows('❄ Frio'))

    await step($)
    expect(await drawn(footer)).toContain(shows('59m'))
    await footer.unmount()
  })

  test('a response that does not say its lifetime is counted as 1 hour', async ($, on) => {
    engine(on)
    mock.clock(on)
    answer(on)
    await start($, on)
    const footer = await $.ui.mount(FOOTER)
    await step($)
    expect(await drawn(footer)).toContain(shows('59m'))
    await footer.unmount()
  })

  test('a response that says 5 minutes counts down 5 minutes', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    answer(on, { ephemeral_5m_input_tokens: 500 })
    await start($, on)
    const footer = await $.ui.mount(FOOTER)
    await step($)
    expect(await drawn(footer)).toContain(shows('4m'))
    await mocked.advance(6 * 60_000)
    expect(await drawn(footer)).toContain(shows('❄ Frio'))
    await footer.unmount()
  })

  /** The band above the prompt, with the first-run setup guide closed so the cold band can show. */
  const coldBand = async ($: Engine) => {
    const band = await $.ui.mount(DESK_BAND)
    if (await band.find({ key: 'setup-perfil-auto' })) {
      await band.press({ key: 'setup-next' })
      await band.press({ key: 'setup-close' })
    }
    return band
  }

  test('Compact appears only once the cache is cold, and a click compacts', async ($, on) => {
    engine(on)
    on('session.usage', () => ({ value: { context: { tokens: 500_000, window: 1_000_000, percent: 50 } } }) as never)
    const mocked = mock.clock(on)
    answer(on, { ephemeral_1h_input_tokens: 500, ephemeral_5m_input_tokens: 0 })
    let compacted = 0
    let note = ''
    on('command.run', (_$, e) => {
      if (e.command === 'compact') note = e.args
      if (e.command === 'compact') compacted++
      return { text: 'ok' }
    })
    await start($, on)
    await step($)
    await mocked.advance(59 * 60_000)
    // Still warm: no band (only the first-run guide, closed here), so nothing to compact yet.
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-next' })
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await noBand($, DESK_BAND)
    await mocked.advance(2 * 60_000)
    const band = await $.ui.mount(DESK_BAND)
    expect(await band.find({ key: 'cold-compact' })).toBeDefined()
    await band.press({ key: 'cold-compact' })
    // The bar asks for an optional note first; Enter in it compacts with the note as /compact's instructions.
    await band.input({ key: 'compact-note', text: 'keep the API decisions' })
    await mocked.advance(100)
    // The test kit's compaction has no transcript to run over, so only the call is checked here.
    expect(compacted).toBe(1)
    expect(note).toBe('keep the API decisions')
    await band.unmount()
  })

  test('/esforco cold shows Cold and the Compact button at once, for testing', async ($, on) => {
    engine(on)
    mock.clock(on)
    answer(on, { ephemeral_1h_input_tokens: 500 })
    await start($, on)
    const footer = await $.ui.mount(FOOTER)
    await step($)
    const reply = await $.command.run({ command: 'esforco', args: 'cold' })
    expect(String(reply.text)).toContain('frio')
    expect(await drawn(footer)).toContain(shows('❄ Frio'))
    expect(await footer.find({ key: 'compact' })).toBeUndefined()
    const band = await coldBand($)
    expect(await band.find({ key: 'cold-compact' })).toBeDefined()
    await band.unmount()
    await footer.unmount()
  })

  test('a compact that fails says why in a toast, nothing breaks', async ($, on) => {
    engine(on)
    on('session.usage', () => ({ value: { context: { tokens: 500_000, window: 1_000_000, percent: 50 } } }) as never)
    const mocked = mock.clock(on)
    answer(on, { ephemeral_5m_input_tokens: 500 })
    on('command.run', (_$, e) => {
      if (e.command === 'compact') throw new Error('compact is not available here')
      return { text: 'ok' }
    })
    const toasts: string[] = []
    on('ui.toast', (_$, e) => {
      toasts.push(String((e as { text?: string }).text ?? e))
      return { value: undefined } as never
    })
    await start($, on)
    const footer = await $.ui.mount(FOOTER)
    const band = await coldBand($)
    await step($)
    await mocked.advance(6 * 60_000)
    await band.press({ key: 'cold-compact' })
    // The bar asks for an optional note first; Compact runs it.
    await band.press({ key: 'compact-go' })
    expect(toasts.join(' ')).toContain('falha ao compactar')
    expect(await drawn(footer)).toContain(shows('❄ Frio'))
    await band.unmount()
    await footer.unmount()
  })
})

describe('cache guard', () => {
  test('on Fable Auto neither judges nor changes the effort, and the footer says Paused', async ($, on) => {
    engine(on, {}, 'claude-fable-5-1')
    const asked = judgeSays(on, '{"model":"opus","effort":"low","why":"x"}')
    const sent: unknown[] = []
    on('turn.step', async function* (_$, e) {
      sent.push(e.effort)
      return { turnId: e.turnId, index: 0, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
    })
    const footer = await $.ui.mount(FOOTER)
    await $.prompt.submit({ text: 'hard task', wait: false, origin: { kind: 'composer' } })
    const stream = $.turn.step({ turnId: 't1', index: 0, model: 'claude-fable-5-1', effort: 'xhigh', messageCount: 1 })
    for await (const _ of stream) {
      // drain
    }
    expect(asked.length).toBe(0)
    expect(sent).toEqual(['xhigh'])
    expect(await drawn(footer)).toContain('"children":[" Pausado "]')
    await footer.unmount()
  })

  test('a pick made on Opus 5.6 is not applied to a Fable request', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"opus","effort":"low","why":"x"}')
    const sent: unknown[] = []
    on('turn.step', async function* (_$, e) {
      sent.push(e.effort)
      return { turnId: e.turnId, index: 0, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
    })
    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    for (const model of ['claude-opus-5-6', 'claude-fable-5-1']) {
      const stream = $.turn.step({ turnId: 't1', index: 0, model, effort: 'xhigh', messageCount: 1 })
      for await (const _ of stream) {
        // drain
      }
    }
    expect(sent).toEqual(['low', 'xhigh'])
  })
})

describe('footer', () => {
  test('auto sets the effort of the request, never runs /effort or /model', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"sonnet","effort":"low","why":"simple"}')
    const ran = recordCommands(on)
    const sent = recordSteps(on)

    await $.prompt.submit({ text: 'rename the function', wait: false, origin: { kind: 'composer' } })
    await step($, 'medium')

    expect(sent[0].effort).toBe('low')
    expect(ran).toEqual([])
  })

  test('a different model is only suggested, and /esforco switch switches it', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"haiku","effort":"low","why":"simple"}')
    const ran = recordCommands(on)
    const mocked = mock.clock(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await ui.press({ key: 'auto-model' })

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    await mocked.advance(10)
    expect(ran.some(c => c.startsWith('/model'))).toBe(false)
    await ui.redraw()
    expect(await ui.find({ key: 'accept' })).toBeDefined()

    await ui.press({ key: 'accept' })
    expect(ran).toContain('/model haiku')
    await ui.unmount()
  })

  test('Keep turns the suggestion down and it does not come back', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"haiku","effort":"low","why":"simple"}')
    recordCommands(on)
    const mocked = mock.clock(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await ui.press({ key: 'auto-model' })

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    await mocked.advance(10)
    await ui.redraw()
    await ui.press({ key: 'decline' })
    await $.prompt.submit({ text: 'hej igen', wait: false, origin: { kind: 'composer' } })
    await mocked.advance(10)
    await ui.redraw()

    expect(await ui.find({ key: 'accept' })).toBeUndefined()
    await ui.unmount()
  })
})

describe('band', () => {
  for (const surface of ['terminal'] as const) {
    test(`clicking an effort turns auto off and is what the turn runs with (${surface})`, async ($, on) => {
      engine(on)
      const asked = judgeSays(on, '{"model":"haiku","effort":"low","why":"x"}')
      const sent = recordSteps(on)
      const ran = recordCommands(on)

      const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface, ...BAND })
      expect((await ui.find({ key: 'auto' }))?.text).toContain('Auto ligado')

      await ui.press({ key: 'e-xhigh' })
      expect((await ui.find({ key: 'auto' }))?.text).toContain('Auto desligado')
      expect(ran).toEqual([])

      await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
      await step($, 'xhigh')

      expect(asked.length).toBe(0)
      expect(sent[0]).toEqual({ model: 'claude-opus-5-6', effort: 'xhigh' })

      await ui.press({ key: 'auto' })
      expect((await ui.find({ key: 'auto' }))?.text).toContain('Auto ligado')
      await ui.unmount()
    })
  }
})

describe('review fixes', () => {
  // fork pt: hooks classic.* removidos
  test.skip('a model switch that changes the engine effort is not read as you choosing, Auto stays on', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"sonnet","effort":"low","why":"simple"}')
    mock.clock(on)
    on('classic.PostModelSwitch', () => ({}) as never)
    const sent = recordSteps(on)

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    await step($, 'xhigh')
    expect(sent[0].effort).toBe('low')

    // The person picks another model; the engine's own effort for it is different.
    await $.classic.PostModelSwitch({
      from_model: 'claude-opus-5-6',
      to_model: 'claude-sonnet-5-6',
      requested_model: 'sonnet',
      source: 'picker',
      context_tokens: 0,
    } as never)
    await step($, 'medium')

    // Auto still decides: the request keeps the judged effort instead of the engine's 'medium'.
    expect(sent[1].effort).toBe('low')
  })

  test('/esforco switch switches to the suggested model and /esforco keep turns it down', async ($, on) => {
    engine(on)
    judgeSays(on, '{"model":"haiku","effort":"low","why":"simple"}')
    const ran = recordCommands(on)
    const mocked = mock.clock(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await ui.press({ key: 'auto-model' })

    await $.prompt.submit({ text: 'hej', wait: false, origin: { kind: 'composer' } })
    const result = await $.command.run({ command: 'esforco', args: 'switch' })
    await mocked.advance(10)
    expect(String(result.text)).toContain('haiku')
    expect(ran).toContain('/model haiku')

    await $.prompt.submit({ text: 'a new question about something else', wait: false, origin: { kind: 'composer' } })
    const kept = await $.command.run({ command: 'esforco', args: 'keep' })
    expect(String(kept.text)).toContain('Mantendo o modelo atual.')
    await ui.unmount()
  })
})

describe('judge choice (plugin settings)', () => {
  test('readConfig: o juiz é sempre o Haiku (juiz só Claude), o perfil vem em Auto, a orquestração ligada, valores aparados', () => {
    expect(readConfig(undefined).judge).toBe('haiku')
    expect(readConfig({ judge: 'gpt' }).judge).toBe('haiku')
    expect(readConfig({ judge: 'custom' }).judge).toBe('haiku')
    expect(readConfig({ perfil: ' roteiro ' }).perfil).toBe('roteiro')
    expect(readConfig({ perfil: 'outro' }).perfil).toBe('auto')
    expect(readConfig({})).toEqual({
      judge: 'haiku',
      handoffSkill: '',
      handoffAfter: 'continue',
      bias: 0,
      floor: 'low',
      ceiling: 'max',
      hide: ['reason'],
      swampAt: 70,
      layout: 'default',
      compactWith: 'haiku',
      handoffButton: 'advised',
      modelAuto: 'off',
      helpers: 'off',
      orquestracao: 'on',
      theme: 'violet',
      appearance: 'auto',
      perfil: 'auto',
    })
    expect(readConfig({ swampAt: '20' })).toMatchObject({ swampAt: 20 })
    expect(readConfig({ swampAt: '33' }).swampAt).toBe(70)
    expect(readConfig({ handoffSkill: '/session-handoff', handoffAfter: 'confirm' })).toMatchObject({
      handoffSkill: 'session-handoff',
      handoffAfter: 'confirm',
    })
  })

  test('haiku: judging runs without HTTP requests', { options: { judge: 'haiku' } } as never, async ($, on) => {
    engine(on)
    mock.clock(on)
    const asked = judgeSays(on, '{"model":"sonnet","effort":"low","why":"x"}')
    let fetched = 0
    on('http.fetch', () => {
      fetched++
      return { value: { status: 500, ok: false, headers: {}, text: '' } }
    })
    await $.prompt.submit({ text: 'hello there', wait: false, origin: { kind: 'composer' } })
    expect(fetched).toBe(0)
    expect(asked.length).toBe(1)
  })

})

describe('context for the judge', () => {
  test("the assistant's last reply goes along, long and from its end, where its question sits", () => {
    const question = 'Which section should I build: A (simple), B (a complicated multi-step layout) or C?'
    const reply = 'x'.repeat(5000) + ' ' + question
    const text = contextFrom([
      { role: 'user', text: 'make me a new section' },
      { role: 'assistant', text: reply },
    ])
    expect(text).toContain(question)
    expect(text).toContain('user: make me a new section')
    expect(text.length).toBeLessThan(2500)
    expect(contextFrom([])).toBe('')
  })

  test("Haiku is handed the assistant's question and told how to judge an answer to it", async ($, on) => {
    mock.store(on)
    mock.env(on, {})
    mock.clock(on)
    on('prompt.submit', (_$, e) => ({ text: e.text }))
    on('ui.status', () => ({ value: undefined }))
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('session.messages', () => ({
      value: [
        { role: 'user', text: 'make me a new section' },
        { role: 'assistant', text: 'Which one: A (simple) or B (a complicated multi-step layout)?' },
      ],
    }) as never)
    const seen: { system?: string; prompt: string }[] = []
    on('model.complete', (_$, e) => {
      seen.push({ system: e.system, prompt: e.prompt })
      return { value: { isAnswered: true as const, text: '{"model":"opus","effort":"high","why":"B is big"}', usage: USAGE } }
    })
    await $.prompt.submit({ text: 'B', wait: false, origin: { kind: 'composer' } })
    expect(seen[0].prompt).toContain('B (a complicated multi-step layout)')
    expect(seen[0].system).toContain('judge only the work that answer starts')
    expect(seen[0].system).toContain('should I archive this?')
  })
})

describe('model-aware effort', () => {
  test('the judge is told which model runs and that effort is relative to it', async ($, on) => {
    engine(on, {}, 'claude-sonnet-5-6')
    mock.clock(on)
    const seen: { system?: string; prompt: string }[] = []
    on('model.complete', (_$, e) => {
      seen.push({ system: e.system, prompt: e.prompt })
      return { value: { isAnswered: true as const, text: '{"model":"sonnet","effort":"high","why":"x"}', usage: USAGE } }
    })
    await $.prompt.submit({ text: 'refactor the parser', wait: false, origin: { kind: 'composer' } })
    expect(seen[0].prompt).toContain('Atual: sonnet')
    expect(seen[0].system).toContain('Opus at low already does better than Sonnet at xhigh')
  })

})

describe('keys', () => {
  test('auto judges with Haiku without reading .env files', async ($, on) => {
    engine(on, { USERPROFILE: 'C:/Users/x' })
    mock.clock(on)
    const asked = judgeSays(on, '{"model":"sonnet","effort":"low","why":"x"}')
    const read: string[] = []
    on('fs.read', (_$, e) => {
      read.push(e.path)
      return { value: '' } as never
    })
    await $.prompt.submit({ text: 'hello there', wait: false, origin: { kind: 'composer' } })
    expect(read.filter(path => path.includes('.env'))).toEqual([])
    expect(asked.length).toBe(1)
  })
})

describe('setup guide', () => {
  const DESK = { plugin: 'ipm-esforco', surface: 'desktop', ...BAND } as never
  const start = async ($: Engine, on: On) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
  }
  const settings = (on: On) => {
    const set: { key: string; value: unknown }[] = []
    on('config.set', (_$, e) => {
      set.push({ key: e.key, value: e.value })
      return { value: e.value } as never
    })
    return set
  }
  const toasts = (on: On) => {
    const said: string[] = []
    on('ui.toast', (_$, e) => {
      said.push(String((e as { text?: string }).text ?? e))
      return { value: undefined } as never
    })
    return said
  }

  test('an app with no /config row for the plugin: the choices are kept in the store and come back next session', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('config.set', () => ({ deny: 'no /config row with key ipm-esforco.judge ($.config.list names them)' }) as never)
    const said = toasts(on)
    await start($, on)
    const band = await $.ui.mount(DESK)
    await band.press({ key: 'setup-perfil-roteiro' })
    await band.press({ key: 'setup-next' })
    await band.press({ key: 'setup-next' })
    await band.press({ key: 'setup-done' })
    await band.unmount()
    await mocked.advance(16_000)
    expect(said.join(' ')).not.toContain('could not save')
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    await $.command.run({ command: 'esforco', args: 'settings' })
    const panel = await $.ui.mount(DESK)
    // O juiz saiu do painel (tela única); o painel abre na sessão seguinte, com o esforço.
    expect(await panel.find({ key: 'settings-effort-auto' })).toBeDefined()
    await panel.unmount()
  })

  test('o guia tem 3 passos: perfil, nível, aparência (sem juiz nem handoff); Voltar volta um passo', () => {
    expect(setupNext('perfil')).toBe('lean')
    expect(setupNext('lean')).toBe('look')
    expect(passoDoGuia('handoff')).toBe('look')
    expect(setupNext('look')).toBe('done')
    expect(setupNext('done')).toBeNull()
    expect(setupBack('perfil')).toBeNull()
    expect(setupBack('lean')).toBe('perfil')
    expect(setupBack('look')).toBe('lean')
    expect(setupBack('done')).toBe('look')
    expect(setupCounter('perfil')).toBe('1/3')
    expect(setupCounter('lean')).toBe('2/3')
    expect(setupCounter('look')).toBe('3/3')
    expect(setupCounter('done')).toBe('')
  })

  test('opens by itself the first time; the choices are saved together at Done, which closes it for good', async ($, on) => {
    engine(on)
    mock.clock(on)
    const set = settings(on)
    const said = toasts(on)
    await start($, on)
    const band = await $.ui.mount(DESK)
    // 1/3 o perfil: Auto recomendado e cheio; sem o arquivo local, Vídeo não aparece.
    expect(await band.find({ key: 'setup-perfil-auto' })).toBeDefined()
    expect(await band.find({ key: 'setup-perfil-roteiro' })).toBeDefined()
    expect(await band.find({ key: 'setup-perfil-ideias' })).toBeDefined()
    expect(await band.find({ key: 'setup-perfil-geral' })).toBeDefined()
    expect(await band.find({ key: 'setup-perfil-video' })).toBeUndefined()
    expect(await band.find({ key: 'setup-haiku' })).toBeUndefined()
    expect(await band.find({ key: 'setup-custom' })).toBeUndefined()
    expect(await band.find({ key: 'setup-back' })).toBeUndefined()
    await clickable(band, 'setup-actions')
    // Tema IPM: faixa laranja, X branco e título branco, o contador ao lado.
    expect(await drawn(band)).toContain('"backgroundColor":"#c2500a"')
    expect(await drawn(band)).toContain('"alt":"IPM Effort"')
    expect(await drawn(band)).toContain('IPM Effort · configuração  1/3')
    expect(await drawn(band)).toContain('Para que você vai usar?')
    expect(await drawn(band)).toContain('Auto (recomendado)')
    expect(await drawn(band)).not.toContain('Chave de API')
    // The right side: a still SVG (every click redraws the band, and a redrawn animation flickers) with the gradient.
    const first = await drawn(band)
    expect(first).toContain('"type":"Svg"')
    expect(first).not.toContain('"isInteractive":true')
    expect(first).toContain('linearGradient')
    await band.press({ key: 'setup-perfil-ideias' })
    // Nothing is saved yet: each saved setting reloads the plugin and puts a notice in the chat.
    expect(set).toEqual([])
    expect(said).toEqual([])

    // 2/4 the lean: each stop is named and says what it does; the track lights toward the marker.
    expect(await drawn(band)).toContain('2/3')
    expect(await drawn(band)).toContain('Equilíbrio: ')
    await band.press({ key: 'setup-bias4' })
    expect(await drawn(band)).toContain('Máxima qualidade: ')
    expect(await drawn(band)).toContain('{"color":"#ffffff"},"children":["──"]')
    await band.press({ key: 'setup-next' })

    // 3/3 the look (o passo do handoff saiu): match Claude Code, dark or light. Light is picked here.
    expect(await drawn(band)).toContain('3/3')
    expect(await drawn(band)).toContain('Painéis escuros ou claros?')
    expect(await drawn(band)).toContain('◉ Igual ao Claude Code')
    await band.press({ key: 'setup-look-light' })
    expect(await drawn(band)).toContain('◉ Claro')
    await band.press({ key: 'setup-next' })

    // The last word: the footer's buttons and Fable; no step of ticks. Back goes to the look step.
    expect(await drawn(band)).toContain('O Auto pausa no Fable')
    expect(await band.find({ key: 'setup-box-timer' })).toBeUndefined()
    await band.press({ key: 'setup-back' })
    expect(await drawn(band)).toContain('3/3')
    await band.press({ key: 'setup-next' })
    expect(set).toEqual([])
    await band.press({ key: 'setup-done' })
    expect(set).toEqual([
      { key: 'ipm-esforco.effortBias', value: '2' },
      { key: 'ipm-esforco.appearance', value: 'light' },
      { key: 'ipm-esforco.perfil', value: 'ideias' },
    ])
    await band.unmount()
    await noBand($, DESK)

    // A new session: the guide stays closed; /esforco setup opens it again.
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    await noBand($, DESK)
    await $.command.run({ command: 'esforco', args: 'setup' })
    const again = await $.ui.mount(DESK)
    expect(await again.find({ key: 'setup-perfil-auto' })).toBeDefined()
    await again.unmount()
  })

  test('Próximo no perfil mantém o Auto e segue; o rodapé então mostra a engrenagem', async ($, on) => {
    engine(on)
    mock.clock(on)
    const set = settings(on)
    await start($, on)
    const band = await $.ui.mount(DESK)
    await band.press({ key: 'setup-next' })
    expect(set).toEqual([])
    expect(await drawn(band)).toContain('2/3')
    await band.press({ key: 'setup-close' })
    await band.unmount()
    const footer = await $.ui.mount(FOOTER)
    expect(await footer.find({ key: 'setup' })).toBeUndefined()
    expect(await footer.find({ key: 'settings' })).toBeDefined()
    await footer.unmount()
  })

})

describe('judge benchmark', () => {
  const c = (id: string, ok: ('low' | 'medium' | 'high')[], message = 'do a thing please') =>
    ({ id, kind: 'k', current: { model: 'sonnet', effort: 'medium' }, message, ok }) as never

  test('grades an answer as right, too low, too high or missing', () => {
    expect(benchGrade(c('a', ['medium', 'high']), 'high')).toBe('hit')
    expect(benchGrade(c('a', ['medium', 'high']), 'low')).toBe('under')
    expect(benchGrade(c('a', ['low']), 'xhigh')).toBe('over')
    expect(benchGrade(c('a', ['low']), undefined)).toBe('none')
  })

  test('the report counts per judge and lists the misses', () => {
    const cases = [c('a', ['low']), c('b', ['high'])]
    const report = benchReport(cases, [
      { id: 'a', judge: 'haiku', effort: 'low', ms: 300, tokens: 10 },
      { id: 'b', judge: 'haiku', effort: 'medium', ms: 500, tokens: 10 },
    ])
    expect(report).toContain('| haiku | 50% | 1 | 0 | 0 | 500 |')
    expect(report).toContain('haiku b: indicou medium, esperado high')
  })

  test('/esforco bench runs every case through Haiku, keeps follow-ups, and writes the report', async ($, on) => {
    engine(on)
    mock.clock(on)
    const asked = judgeSays(on, '{"model":"sonnet","effort":"low","why":"x"}')
    const cases = { cases: [c('a', ['low'], 'rename foo to bar in utils.ts'), c('f', ['medium'], 'go')] }
    on('fs.read', (_$, e) => ({ value: String(e.path).endsWith('judge-cases.json') ? JSON.stringify(cases) : '' }) as never)
    const written: Record<string, string> = {}
    on('fs.write', (_$, e) => {
      written[String(e.path)] = String(e.text)
      return { value: undefined } as never
    })
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const res = await $.command.run({ command: 'esforco', args: 'bench' })
    expect(asked.length).toBe(1)
    expect(res.text).toContain('| haiku | 100% |')
    expect(res.text).toContain('| fixo medium |')
    expect(Object.keys(written).some(p => p.endsWith('.md'))).toBe(true)
  })
})

describe('short answers to a question', () => {
  test('a short reply after a question goes to the judge; between two steps it keeps the effort', () => {
    const asked = 'user: tidy up\nassistant: Done. Should I archive it?'
    const told = 'user: add export\nassistant: Added the button. Next I wire it up.'
    expect(endsOnQuestion(asked)).toBe(true)
    expect(endsOnQuestion(told)).toBe(false)
    expect(endsOnQuestion('')).toBe(false)
    expect(keepsEffort('yes', asked)).toBe(false)
    expect(keepsEffort('go', told)).toBe(true)
    expect(keepsEffort('build the whole thing', told)).toBe(false)
  })

  test('"yes" to "should I archive it?" is judged, not kept', async ($, on) => {
    const said: { role: string; text: string }[] = []
    engine(on, {}, 'claude-sonnet-5-6', said)
    mock.clock(on)
    const asked = judgeSays(on, '{"model":"sonnet","effort":"high","why":"x"}')
    await $.prompt.submit({ text: 'refactor the sync engine end to end', wait: false, origin: { kind: 'composer' } })
    said.push({ role: 'assistant', text: 'Done. Should I archive the old branch?' })
    await $.prompt.submit({ text: 'yes', wait: false, origin: { kind: 'composer' } })
    expect(asked.length).toBe(2)
  })
})

describe('images', () => {
  test('the judge is told what the message carries', () => {
    expect(withAttachments('fix this', [{ type: 'image' }, { type: 'image' }])).toContain('[The message comes with 2 images to look at.]')
    expect(withAttachments('fix this')).toBe('fix this')
  })

  test('"fix this" with a screenshot is judged, not kept as a follow-up', async ($, on) => {
    engine(on, {}, 'claude-sonnet-5-6')
    mock.clock(on)
    const asked = judgeSays(on, '{"model":"sonnet","effort":"medium","why":"x"}')
    await $.prompt.submit({ text: 'refactor the sync engine end to end', wait: false, origin: { kind: 'composer' } })
    await $.prompt.submit({ text: 'fix this', wait: false, origin: { kind: 'composer' }, attachments: [{ type: 'image', mediaType: 'image/png' }] } as never)
    expect(asked.length).toBe(2)
    expect(asked[1]).toContain('1 image')
  })
})

describe('compaction by Haiku', () => {
  const SUMMARY = '1. Primary request: rename userId across the app. ' + 'Details. '.repeat(40)
  const said = [
    { role: 'user', text: 'rename this variable to userId', toolUses: [] },
    { role: 'assistant', text: 'Renamed in 4 files.', toolUses: [{ tool_use_id: 't1', tool: 'Edit', input: { file_path: 'a.ts' }, text: 'x'.repeat(5000) }] },
  ]
  /** Claude Code's own compaction beneath the mod, and whether it ran. */
  const core = (on: On) => {
    const ran = { core: 0 }
    on('session.compact', (_$, e) => {
      ran.core++
      return { messages: [{ role: 'user', text: 'core summary', toolUses: [] }] } as never
    })
    return ran
  }

  test('the last messages reach Haiku nearly whole: the code just written is not cut to 400 characters', () => {
    const code = 'x'.repeat(5000)
    const old = Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `turn ${i}`, toolUses: [{ tool: 'Edit', input: { new_string: code }, text: code }] }))
    const text = compactTranscript(old as never)
    // The first message is cut, the last one is whole.
    expect(text.split('turn 0')[1].split('turn 1')[0]).toContain('more characters')
    expect(text.split('turn 9')[1]).not.toContain('more characters')
  })

  test('the transcript names each tool call and cuts long results', () => {
    // Two messages are all tail; with the tail held to the same 2000 the cut shows.
    const text = compactTranscript(said as never, 2000, 2000)
    expect(text).toContain('USER: rename this variable to userId')
    expect(text).toContain('[Edit {"file_path":"a.ts"}]')
    expect(text).toContain('[3000 more characters]')
  })

  test('Haiku 5.5 writes the summary, with the note typed after /compact; Claude Code does not compact', async ($, on) => {
    engine(on, {}, 'claude-opus-5-6', said as never)
    const ran = core(on)
    const asked: { model: string; prompt: string }[] = []
    on('model.complete', (_$, e) => {
      asked.push({ model: e.model, prompt: e.prompt })
      return { value: { isAnswered: true as const, text: SUMMARY, usage: USAGE } }
    })
    const out = (await $.session.compact({ instructions: 'keep the API decisions' })) as { messages?: { text: string }[] }
    expect(ran.core).toBe(0)
    expect(asked[0].model).toBe('claude-haiku-5-5')
    expect(asked[0].prompt).toContain('keep the API decisions')
    expect(out.messages?.[0].text).toContain('rename userId across the app')
  })

  test('when Haiku fails, Claude Code compacts as usual and a toast says why', async ($, on) => {
    engine(on)
    const ran = core(on)
    const toasts: string[] = []
    on('ui.toast', (_$, e) => {
      toasts.push(String((e as { text?: string }).text ?? JSON.stringify(e)))
      return { value: undefined } as never
    })
    on('model.complete', () => ({ value: { isAnswered: false as const, reason: 'api-error', status: 500 } }) as never)
    await $.session.compact({})
    expect(ran.core).toBe(1)
    expect(toasts.join(' ')).toContain('Haiku não conseguiu compactar')
  })

  test("set to the chat's model, Claude Code compacts and Haiku is never asked", { options: { compactWith: 'session' } } as never, async ($, on) => {
    engine(on)
    const ran = core(on)
    let asked = 0
    on('model.complete', () => {
      asked++
      return { value: { isAnswered: true as const, text: SUMMARY, usage: USAGE } }
    })
    await $.session.compact({})
    expect(ran.core).toBe(1)
    expect(asked).toBe(0)
  })
})

describe('deciding glow', () => {
  const op = (svg: string | null) => Number(/\.r\{opacity:([\d.]+)/.exec(svg ?? '')?.[1] ?? NaN)
  test('rises, holds at full while deciding as a still image, then fades from full in short pieces', () => {
    const at = (end: number | null, now: number) => judgeGlowAt(1000, end, now)
    expect(at(null, 999)).toBeNull()
    expect(op(at(null, 1000))).toBe(0)
    expect(op(at(null, 1000 + JUDGE_RISE_MS / 2))).toBeGreaterThan(0.3)
    // Held: no animation at all, so an old copy drawn again cannot restart anything.
    for (const now of [1000 + JUDGE_RISE_MS, 1900, 9000]) {
      expect(at(null, now)).not.toContain('animation')
      expect(op(at(null, now))).toBe(0.85)
    }
    // A verdict after the rise: the fade starts at once, from full, in pieces of JUDGE_STEP_MS.
    expect(op(at(3000, 3000))).toBe(0.85)
    expect(at(3000, 3000)).toContain('animation:r ' + (JUDGE_PIECE_MS / 1000).toFixed(3) + 's linear forwards')
    expect(at(3000, 3000 + JUDGE_FADE_MS)).toBeNull()
    // A verdict inside the rise: the rise finishes first, so the fade never starts from half-way.
    expect(op(at(1100, 1300))).toBeLessThan(0.85)
    expect(op(at(1100, 1000 + JUDGE_RISE_MS))).toBe(0.85)
    expect(at(1100, 1000 + JUDGE_RISE_MS + JUDGE_FADE_MS)).toBeNull()
  })
  test('each piece runs along the true curve for longer than the app takes to redraw, so the fade never stands still or goes up', () => {
    const pts = (svg: string) => [...svg.matchAll(/(\d+)%\{opacity:([\d.]+)\}/g)].map(m => Number(m[2]))
    for (let t = 0; t < JUDGE_FADE_MS; t += 37) {
      const p = pts(judgeGlowSvg('fade', t))
      expect(p.length).toBe(5)
      // Starts on the curve, only goes down, and ends where the curve is at the end of the piece.
      expect(Math.abs(p[0] - judgeBrightnessAt('fade', t))).toBeLessThan(0.001)
      for (let k = 1; k < 5; k++) expect(p[k]).toBeLessThanOrEqual(p[k - 1])
      expect(Math.abs(p[4] - judgeBrightnessAt('fade', Math.min(JUDGE_FADE_MS, t + JUDGE_PIECE_MS)))).toBeLessThan(0.001)
    }
    expect(JUDGE_PIECE_MS).toBeGreaterThan(120)
    expect(pts(judgeGlowSvg('fade', JUDGE_FADE_MS - 10))[4]).toBe(0)
    expect(Math.abs(judgeBrightnessAt('fade', JUDGE_FADE_MS / 2) - 0.425)).toBeLessThan(0.001)
  })
})

describe('cold band', () => {
  test('shows above the prompt when the cache is cold, compacts in one click, and hides until the next cold', async ($, on) => {
    engine(on)
    mock.clock(on)
    on('session.compact', () => ({ value: { messages: [] } }) as never)
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const DESK = { plugin: 'ipm-esforco', surface: 'desktop', ...BAND } as never
    const guide = await $.ui.mount(DESK)
    await guide.press({ key: 'setup-next' })
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'cold' })
    const band = await $.ui.mount(DESK)
    expect(await drawn(band)).toContain('O chat esfriou')
    expect(await drawn(band)).toContain('class=\\"f\\"')
    await band.press({ key: 'cold-hide' })
    await band.unmount()
    await noBand($, DESK)
  })
})

describe('handoff', () => {
  test('the first message carries the handoff and what to do next', () => {
    expect(handoffMessage(' the plan ', 'continue')).toBe(
      'Handoff do chat anterior:\n\nthe plan\n\nContinue com a próxima etapa. Se a etapa estiver marcada como "depende do usuário", explique o que precisa e aguarde.',
    )
    expect(handoffMessage('x', 'confirm')).toContain('aguarde minha resposta')
    // Full: the skill saved the handoff; its last words may only say so. The new chat reads what it saved first.
    const full = handoffMessage("I've saved the handoff.", 'continue', 'session-handoff')
    expect(full).toContain('foi executado /session-handoff')
    expect(full).toContain('Primeiro leia o handoff salvo por /session-handoff')
    expect(full).toContain('HANDOFF.md')
    expect(full).toContain('Continue com a próxima etapa')
  })

  test('the prompt asks for checked work, marked user steps and git na última conferência', () => {
    expect(HANDOFF_PROMPT).toContain('depende do usuário')
    expect(HANDOFF_PROMPT).toContain('na última conferência')
    expect(HANDOFF_PROMPT).toContain('Não apresente trabalho planejado, pulado ou sem teste como concluído')
    expect(HANDOFF_PROMPT).toContain('Não use ferramentas')
  })

  /** Presses ⇥ in the footer, makes the choices in the handoff bar, and presses Go. */
  async function handOff($: Engine, footer: { press: (at: { key: string }) => Promise<unknown> }, keys: string[] = [], after?: string) {
    await footer.press({ key: 'handoff' })
    const bar = await $.ui.mount(DESK_BAND)
    for (const key of keys) await bar.press({ key })
    if (after) await bar.select({ key: 'handoff-after', value: after })
    await bar.press({ key: 'handoff-go' })
    await bar.unmount()
  }

  function handoffEngine(on: On, said: { role: string; text: string }[] = []) {
    mock.store(on)
    mock.env(on, { IPM_EFFORT_MODEL_UI: '1' })
    on('ui.status', () => ({ value: undefined }))
    on('session.messages', () => ({ value: said }) as never)
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('command.list', () => ({ value: [{ name: 'model' }, { name: 'effort' }] as never }))
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    const forked: string[] = []
    on('model.fork', (_$, e) => {
      forked.push(e.prompt)
      return { value: { isAnswered: true, text: 'Goal: quick.', usage: USAGE } } as never
    })
    const ran: string[] = []
    on('command.run', (_$, e) => {
      ran.push(e.command)
      return { text: 'ok' }
    })
    const submitted: string[] = []
    on('prompt.submit', (_$, e) => {
      submitted.push(e.text)
      return { text: e.text }
    })
    on('turn.complete', (_$, e) => ({ text: e.answer }))
    return { forked, ran, submitted }
  }

  test('⇥ opens the handoff bar; it says what happens and starts nothing until Go', async ($, on) => {
    const { forked } = handoffEngine(on)
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await footer.press({ key: 'handoff' })
    const bar = await $.ui.mount(DESK_BAND)
    await clickable(bar, 'handoff-actions')
    expect(await drawn(bar)).toContain('Handoff')
    expect(await drawn(bar)).toContain('Poucos segundos')
    await bar.select({ key: 'handoff-after', value: 'copy' })
    expect(await drawn(bar)).toContain('"value":"copy"')
    await mocked.advance(2500)
    expect(forked).toEqual([])
    await bar.press({ key: 'handoff-close' })
    await bar.unmount()
    const after = await $.ui.mount(DESK_BAND)
    expect(await after.find({ key: 'handoff-go' })).toBeUndefined()
    await after.unmount()
    await footer.unmount()
  })

  test('on a cold cache, Quick is written by Haiku from the transcript, not a fork that rereads the chat', async ($, on) => {
    const { forked, submitted } = handoffEngine(on, [{ role: 'user', text: 'build the thing' }, { role: 'assistant', text: 'built it' }])
    const asked: string[] = []
    on('model.complete', (_$, e) => {
      asked.push(String(e.model))
      return { value: { isAnswered: true as const, text: `Goal: from Haiku. ${'x'.repeat(120)}`, usage: USAGE } }
    })
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    await $.command.run({ command: 'esforco', args: 'cold' })
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer, ['handoff-quick'])
    await mocked.advance(2500)
    expect(forked).toEqual([])
    expect(asked.some(m => m.includes('haiku'))).toBe(true)
    expect(submitted.some(t => t.includes('Goal: from Haiku'))).toBe(true)
    await footer.unmount()
  })

  test('hotVisible: closed, the band stays away for its window and comes back once at 95%', () => {
    const heat = { kind: 'five_hour', percent: 82, resetsAt: '2026-10-10T20:00:00Z' }
    expect(hotVisible(heat, null)).toBe(true)
    const closed = { window: 'five_hour ' + Math.round(new Date(heat.resetsAt).getTime() / 900_000), percent: 82 }
    expect(hotVisible({ ...heat, percent: 91 }, closed)).toBe(false)
    expect(hotVisible({ ...heat, percent: 96 }, closed)).toBe(true)
    expect(hotVisible({ ...heat, percent: 96 }, { ...closed, percent: 96 })).toBe(false)
    expect(hotVisible({ ...heat, resetsAt: '2026-10-11T01:00:00Z' }, closed)).toBe(true)
  })

  test('with a skill set, Quick forks and Full runs the skill', { options: { handoffSkill: 'session-handoff' } } as never, async ($, on) => {
    const { forked, ran, submitted } = handoffEngine(on)
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer, ['handoff-quick'])
    await mocked.advance(2500)
    expect(forked).toEqual([HANDOFF_PROMPT])
    expect(ran).not.toContain('session-handoff')
    expect(ran).toContain('clear')
    await handOff($, footer, ['handoff-full'])
    await mocked.advance(1000)
    expect(ran).toContain('session-handoff')
    expect(forked).toHaveLength(1)
    // The skill's last words only say it saved the handoff: the new chat is told to read what it saved.
    await $.turn.complete({ turnId: 't2', answer: "I've saved the handoff.", durationMs: 1, isAborted: false, reason: 'answer' } as never)
    await mocked.advance(2500)
    expect(submitted.at(-1)).toContain('Primeiro leia o handoff salvo por /session-handoff')
    await footer.unmount()
  })

  test('the bar opens on the choice made last', { options: { handoffSkill: 'session-handoff' } } as never, async ($, on) => {
    handoffEngine(on)
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer, ['handoff-full'], 'confirm')
    await mocked.advance(1000)
    await $.turn.complete({ turnId: 't1', answer: 'Goal: full.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    await mocked.advance(1500)
    await footer.press({ key: 'handoff' })
    const bar = await $.ui.mount(DESK_BAND)
    expect(await drawn(bar)).toContain('"/session-handoff"')
    expect(await drawn(bar)).toContain('"value":"confirm"')
    await bar.unmount()
    await footer.unmount()
  })

  test("without a skill, Full is IPM Effort's own: a turn that checks git and saves HANDOFF.md, no fork", async ($, on) => {
    const { forked, submitted } = handoffEngine(on)
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await footer.press({ key: 'handoff' })
    const bar = await $.ui.mount(DESK_BAND)
    await bar.press({ key: 'handoff-full' })
    expect(await drawn(bar)).toContain('Salva HANDOFF.md')
    await bar.press({ key: 'handoff-go' })
    await mocked.advance(2500)
    expect(forked).toEqual([])
    expect(submitted.some(t => t.includes('Reescreva HANDOFF.md'))).toBe(true)
    await bar.unmount()
    await footer.unmount()
  })

  test('Keep chat & copy copies the handoff and clears nothing', async ($, on) => {
    const { ran, submitted } = handoffEngine(on)
    const copied: string[] = []
    on('ui.copy', (_$, e) => {
      copied.push(e.text)
      return { value: { isCopied: true } } as never
    })
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer, [], 'copy')
    await mocked.advance(2500)
    expect(copied).toHaveLength(1)
    expect(copied[0]).toContain('Goal: quick.')
    expect(copied[0]).toContain('Continue com a próxima etapa.')
    expect(ran).not.toContain('clear')
    expect(submitted).toEqual([])
    await footer.unmount()
  })

  test('a handoff card shows above the prompt, not under the reply: handing off, then landed, gone after the next message', async ($, on) => {
    handoffEngine(on)
    on('ui.copy', () => ({ value: { isCopied: true } }) as never)
    on('ui.render', { component: 'AssistantMessage' }, (h, e) => {
      const { Text } = h.ui.resolve(e)
      return Text({ children: e.props.text } as never) as never
    })
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const reply = (text: string) =>
      ({ plugin: 'ipm-esforco', surface: 'desktop', component: 'AssistantMessage', props: { text, isFirstOfReply: true } }) as never
    await $.turn.complete({ turnId: 't1', answer: 'Last reply.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    const footer = await $.ui.mount(FOOTER)
    await footer.press({ key: 'handoff' })
    const bar = await $.ui.mount(DESK_BAND)
    await bar.select({ key: 'handoff-after', value: 'copy' })
    await bar.press({ key: 'handoff-go' })
    await bar.unmount()
    // The first-run guide comes before the card: closed here.
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    const under = await $.ui.mount(reply('Last reply.'))
    expect(await under.find({ key: 'reply-handoff' })).toBeUndefined()
    await under.unmount()
    const during = await $.ui.mount(DESK_BAND)
    expect(await drawn(during)).toContain('Passando o contexto…')
    await during.unmount()
    await mocked.advance(2500)
    const landed = await $.ui.mount(DESK_BAND)
    expect(await drawn(landed)).toContain('Handoff copiado')
    expect(await landed.find({ key: 'card-close' })).toBeDefined()
    await landed.unmount()
    await $.prompt.submit({ text: 'next', wait: false, origin: { kind: 'composer' } })
    await $.turn.complete({ turnId: 't2', answer: 'Next reply.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    // The card is gone: the band draws whatever else it has, or nothing.
    const after = await $.ui.mount(DESK_BAND).catch(() => null)
    expect(after ? await after.find({ key: 'reply-handoff' }) : undefined).toBeUndefined()
    await after?.unmount()
    await footer.unmount()
  })

  test('if the clipboard refuses, the handoff goes in the prompt box', async ($, on) => {
    const { ran } = handoffEngine(on)
    on('ui.copy', () => ({ value: { isCopied: false, reason: 'no clipboard' } }) as never)
    const filled: string[] = []
    on('prompt.fill', (_$, e) => {
      filled.push(e.text)
      return { isFilled: true } as never
    })
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer, [], 'copy')
    await mocked.advance(2500)
    expect(filled.join('')).toContain('Goal: quick.')
    expect(ran).not.toContain('clear')
    await footer.unmount()
  })

  test('the handoff is written by a fork: no turn in the chat, then cleared and sent', async ($, on) => {
    mock.store(on)
    mock.env(on, { IPM_EFFORT_MODEL_UI: '1' })
    on('ui.status', () => ({ value: undefined }))
    on('session.messages', () => ({ value: [] }) as never)
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('command.list', () => ({ value: [{ name: 'model' }, { name: 'effort' }] as never }))
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    const forked: string[] = []
    on('model.fork', (_$, e) => {
      forked.push(e.prompt)
      return { value: { isAnswered: true, text: 'Goal: fork it. Next: ship.', usage: USAGE } } as never
    })
    const ran: string[] = []
    on('command.run', (_$, e) => {
      ran.push(e.command)
      return { text: 'ok' }
    })
    const submitted: string[] = []
    on('prompt.submit', (_$, e) => {
      submitted.push(e.text)
      return { text: e.text }
    })
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer)
    await mocked.advance(1000)
    expect(forked).toEqual([HANDOFF_PROMPT])
    expect(submitted).not.toContain(HANDOFF_PROMPT)
    await mocked.advance(1500)
    expect(ran).toContain('clear')
    expect(submitted.at(-1)).toContain('Goal: fork it. Next: ship.')
    await footer.unmount()
  })

  test('without a fork (no reply yet, or it failed) the handoff is written as a turn, then cleared and sent', async ($, on) => {
    // engine() without its prompt.submit, so this test can see what the mod sends.
    mock.store(on)
    mock.env(on, { IPM_EFFORT_MODEL_UI: '1' })
    on('ui.status', () => ({ value: undefined }))
    on('session.messages', () => ({ value: [] }) as never)
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('command.list', () => ({ value: [{ name: 'model' }, { name: 'effort' }] as never }))
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    const ran: string[] = []
    on('command.run', (_$, e) => {
      ran.push(e.command)
      return { text: 'ok' }
    })
    const submitted: string[] = []
    on('prompt.submit', (_$, e) => {
      submitted.push(e.text)
      return { text: e.text }
    })
    on('turn.complete', (_$, e) => ({ text: e.answer }))
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer)
    await mocked.advance(1000)
    expect(submitted.at(-1)).toBe(HANDOFF_PROMPT)
    await $.turn.complete({ turnId: 't9', answer: 'Goal: ship it. Next: tests.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    await mocked.advance(1500)
    expect(ran).toContain('clear')
    expect(submitted.at(-1)).toContain('Goal: ship it. Next: tests.')
    expect(submitted.at(-1)).toContain('Continue com a próxima etapa.')
    await footer.unmount()
  })

  test('a fork that writes nothing says why: in a toast and in /esforco debug, and the turn takes over', async ($, on) => {
    mock.store(on)
    mock.env(on, { IPM_EFFORT_MODEL_UI: '1' })
    on('ui.status', () => ({ value: undefined }))
    on('session.messages', () => ({ value: [] }) as never)
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('command.list', () => ({ value: [{ name: 'model' }, { name: 'effort' }] as never }))
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    on('model.fork', () => ({ value: { isAnswered: false, reason: 'api-error', status: 529, error: 'overloaded', usage: USAGE } }) as never)
    on('command.run', () => ({ text: 'ok' }))
    const submitted: string[] = []
    on('prompt.submit', (_$, e) => {
      submitted.push(e.text)
      return { text: e.text }
    })
    const toasts: string[] = []
    on('ui.toast', (_$, e) => {
      toasts.push(String((e as { text?: string }).text ?? e))
      return { value: undefined } as never
    })
    const mocked = mock.clock(on)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const footer = await $.ui.mount(FOOTER)
    await handOff($, footer)
    await mocked.advance(1000)
    expect(submitted.at(-1)).toBe(HANDOFF_PROMPT)
    expect(toasts.join(' ')).toContain('api-error 529 overloaded')
    const debug = String((await $.command.run({ command: 'esforco', args: 'debug' })).text)
    expect(debug).toContain('último fork: api-error 529 overloaded')
    await footer.unmount()
  })

  test('the fork outcome names the reason, or what an answer cost', () => {
    expect(forkOutcome({ isAnswered: false, reason: 'nothing-to-fork' }, 0)).toBe('nothing-to-fork (0.0s)')
    expect(forkOutcome({ isAnswered: false, reason: 'aborted', usage: USAGE }, 2500)).toBe('aborted (2.5s)')
    expect(forkOutcome({ isAnswered: false, reason: 'api-error', status: null, error: 'unknown', usage: USAGE }, 0)).toBe('api-error sem resposta unknown (0.0s)')
    expect(forkOutcome(new Error('refused from a timer'), 100)).toBe('Falha: refused from a timer (0.1s)')
    const usage = { input_tokens: 10, output_tokens: 700, cache_read_input_tokens: 90, cache_creation_input_tokens: 0 }
    expect(forkOutcome({ isAnswered: true, text: 'Goal', usage }, 4000)).toBe('respondeu, 700 tokens de saída, 90% em cache (4.0s)')
    expect(forkOutcome({ isAnswered: true, text: '  ', usage }, 0)).toBe('resposta vazia (0.0s)')
  })
})

describe('swamp band and setup entry', () => {
  const start = async ($: Engine, on: On) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
  }

  test('the swamp band waits for the threshold set: 21% of a 1M window is not swamped at the default 70%', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 208_000, window: 1_000_000, percent: 21 } } }) as never)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    // Nothing to draw above the prompt: the engine has no band to mount.
    const band = await $.ui.mount(DESK_BAND).catch(() => null)
    expect(band ? await drawn(band) : '').not.toContain('O chat está lotando')
    await band?.unmount()
  })

  test('at a 20% threshold the same chat is swamped', { options: { swampAt: '20' } } as never, async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 208_000, window: 1_000_000, percent: 21 } } }) as never)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain('O chat está lotando')
    await band.unmount()
  })

  test('a swamped context shows Compact and Handoff above the prompt; closing hides it until the context grows', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    let tokens = 180_000
    on('session.usage', () => ({ value: { context: { tokens, window: 250_000, percent: Math.round(tokens / 2_500) } } }) as never)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain('O chat está lotando')
    expect(await drawn(band)).toContain('180k tokens')
    expect(await band.find({ key: 'swamp-compact' })).toBeDefined()
    expect(await band.find({ key: 'swamp-handoff' })).toBeDefined()
    await band.press({ key: 'swamp-close' })
    await band.unmount()
    await noBand($, DESK_BAND)
    tokens = 240_000
    await mocked.advance(16_000)
    const again = await $.ui.mount(DESK_BAND)
    expect(await drawn(again)).toContain('240k tokens')
    await again.unmount()
  })

  test('the swamp band waits while a turn runs and comes back when it ends', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('turn.complete', () => ({ text: '' }) as never)
    on('session.usage', () => ({ value: { context: { tokens: 200_000, window: 250_000, percent: 80 } } }) as never)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    await $.prompt.submit({ text: '/status', wait: false, origin: { kind: 'composer' } })
    const busy = await $.ui.mount(DESK_BAND).catch(() => null)
    expect(busy ? await drawn(busy) : '').not.toContain('O chat está lotando')
    await busy?.unmount()
    await $.turn.complete({ turnId: 't1', answer: 'Done.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    const after = await $.ui.mount(DESK_BAND)
    expect(await drawn(after)).toContain('O chat está lotando')
    await after.unmount()
  })

  test('while compacting, the swamp band steps aside: the card under the reply says it', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    let release = () => {}
    on('command.run', (_$, e) => {
      if (e.command !== 'compact') return { text: 'ok' }
      return new Promise(resolve => {
        release = () => resolve({ text: 'ok' })
      }) as never
    })
    on('session.usage', () => ({ value: { context: { tokens: 200_000, window: 250_000, percent: 80 } } }) as never)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    const band = await $.ui.mount(DESK_BAND)
    await band.press({ key: 'swamp-compact' })
    const pressed = band.press({ key: 'compact-go' })
    await mocked.advance(100)
    const during = await $.ui.mount(DESK_BAND).catch(() => null)
    expect(during ? await drawn(during) : '').not.toContain('O chat está lotando')
    expect(await during?.find({ key: 'swamp-compact' })).toBeUndefined()
    release()
    await pressed
    await during?.unmount()
    await band.unmount()
  })

  test('Compact shows its card above the prompt at once: Compacting while it runs, then Compact complete until the next reply', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    let release = () => {}
    on('command.run', (_$, e) => {
      if (e.command !== 'compact') return { text: 'ok' }
      return new Promise(resolve => {
        release = () => resolve({ text: 'ok' })
      }) as never
    })
    on('session.usage', () => ({ value: { context: { tokens: 200_000, window: 250_000, percent: 80 } } }) as never)
    on('turn.complete', (_$, e) => ({ text: e.answer }))
    on('ui.render', { component: 'AssistantMessage' }, (h, e) => {
      const { Text } = h.ui.resolve(e)
      return Text({ children: e.props.text } as never) as never
    })
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    await $.turn.complete({ turnId: 't1', answer: 'Last reply.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    const reply = () => $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', component: 'AssistantMessage', props: { text: 'Last reply.', isFirstOfReply: true } } as never)
    const band = await $.ui.mount(DESK_BAND)
    await band.press({ key: 'swamp-compact' })
    const pressed = band.press({ key: 'compact-go' })
    await mocked.advance(100)
    expect(await drawn(band)).toContain('Compactando…')
    // Not under the old reply: after a compact no reply sits past the boundary.
    const during = await reply()
    expect(await during.find({ key: 'reply-handoff' })).toBeUndefined()
    await during.unmount()
    release()
    await pressed
    expect(await drawn(band)).toContain('Compactação concluída')
    await band.unmount()
    // The first reply after it takes it away.
    await $.turn.complete({ turnId: 't2', answer: 'Next reply.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    const later = await $.ui.mount(DESK_BAND)
    expect(await drawn(later)).not.toContain('Compactação concluída')
    await later.unmount()
  })

  test('a swamped chat draws no card under the reply: the band above the prompt says it', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 200_000, window: 250_000, percent: 80 } } }) as never)
    on('turn.complete', (_$, e) => ({ text: e.answer }))
    // The app's own drawing of a reply block, beneath the plugin.
    on('ui.render', { component: 'AssistantMessage' }, (h, e) => {
      const { Text } = h.ui.resolve(e)
      return Text({ children: e.props.text } as never) as never
    })
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    await $.turn.complete({ turnId: 't1', answer: 'First answer.', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    const reply = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', component: 'AssistantMessage', props: { text: 'First answer.', isFirstOfReply: true } } as never)
    expect(await reply.find({ key: 'reply-warn' })).toBeUndefined()
    expect(await drawn(reply)).not.toContain('O chat está lotando')
    await reply.unmount()
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain('O chat está lotando')
    await band.unmount()
  })

  test('/esforco save switches modo economia ligado and off', async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    expect(String((await $.command.run({ command: 'esforco', args: 'save' })).text)).toContain('modo economia ligado')
    expect(String((await $.command.run({ command: 'esforco', args: 'save' })).text)).toContain('modo economia desligado')
  })

  test('save mode paints the footer level ember; off again, it is purple', { options: { theme: 'violet' } } as never, async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    await $.command.run({ command: 'esforco', args: 'save' })
    const footer = await $.ui.mount(FOOTER)
    expect(await drawn(footer)).toContain('"color":"#f08a3c"')
    await $.command.run({ command: 'esforco', args: 'save' })
    await footer.unmount()
    const again = await $.ui.mount(FOOTER)
    const text = await drawn(again)
    expect(text).not.toContain('"color":"#f08a3c"')
    expect(text).toContain('"color":"#a79cf7"')
    await again.unmount()
  })

  test('the setup can be closed with the cross; the footer then offers Setup, which opens it again', async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await noBand($, DESK_BAND)
    const footer = await $.ui.mount(FOOTER)
    expect(await footer.find({ key: 'setup' })).toBeDefined()
    await footer.press({ key: 'setup' })
    const reopened = await $.ui.mount(DESK_BAND)
    expect(await reopened.find({ key: 'setup-perfil-auto' })).toBeDefined()
    await reopened.press({ key: 'setup-next' })
    await reopened.press({ key: 'setup-close' })
    await reopened.unmount()
    expect(await footer.find({ key: 'setup' })).toBeUndefined()
    // Once set up, the same place is a gear that opens the settings panel.
    await footer.press({ key: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    expect(await drawn(panel)).toContain('"key":"settings-title"')
    await panel.unmount()
    await footer.unmount()
  })
})

describe('running hot and judge down', () => {
  const start = async ($: Engine, on: On) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
  }

  test('save mode caps at medium, and reset times read short', () => {
    expect(capped('xhigh', true)).toBe('medium')
    expect(capped('low', true)).toBe('low')
    expect(capped('xhigh', false)).toBe('xhigh')
    const now = new Date('2026-10-06T10:00:00').getTime()
    expect(resetLabel('2026-10-06T14:20:00', now)).toBe('14:20')
    expect(resetLabel(null, now)).toBe('')
  })

  test('a limit past 80% shows the running-hot band; save mode can be switched on', async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 1000, window: 200_000, percent: 1 }, rateLimits: [
      { kind: 'five_hour', percentUsed: 84, resetsAt: '2026-10-06T14:20:00Z' },
      { kind: 'seven_day', percentUsed: 40 },
    ] } }) as never)
    const said: string[] = []
    on('ui.toast', (_$, e) => {
      said.push(String((e as { text?: string }).text ?? e))
      return { value: undefined } as never
    })
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain('Limite quase no fim')
    expect(await drawn(band)).toContain('84% do limite de 5 h usado')
    await band.press({ key: 'hot-save' })
    expect(said.join(' ')).toContain('modo economia ligado')
    await band.unmount()
  })

})

describe('settings panel', () => {
  test('the slider tips only close calls; floor and ceiling clamp', () => {
    expect(tipped('medium', 0.6, 1)).toBe('high')
    expect(tipped('medium', 0.9, 1)).toBe('medium')
    expect(tipped('medium', 0.8, 1)).toBe('medium')
    expect(tipped('medium', 0.8, 2)).toBe('high')
    expect(tipped('medium', 0.6, -1)).toBe('low')
    expect(tipped('low', 0.3, -2)).toBe('low')
    expect(tipped('medium', undefined, 2)).toBe('medium')
    expect(bounded('low', 'medium', 'max')).toBe('medium')
    expect(bounded('max', 'low', 'high')).toBe('high')
    expect(parseVerdict('{"model":"opus","effort":"high","sure":0.7,"why":"x"}')?.sure).toBe(0.7)
  })

  const start = async ($: Engine, on: On) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
  }

  test('Open settings opens one page: effort like Claude\'s own picker (Auto or a level) and the model', { options: { judge: 'auto' } } as never, async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    const set: { key: string; value: unknown }[] = []
    on('config.set', (_$, e) => {
      set.push({ key: e.key, value: e.value })
      return { value: e.value } as never
    })
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    expect(await drawn(panel)).toContain('"key":"settings-title"')
    // Uma tela só: sem cartões, sem handoff, alertas, personalizar nem juiz.
    for (const card of ['effort', 'model', 'handoff', 'show', 'judge']) expect(await panel.find({ key: `settings-card-${card}` })).toBeUndefined()
    for (const n of ['auto', 'low', 'medium', 'high', 'xhigh', 'max']) expect(await panel.find({ key: `settings-effort-${n}` })).toBeDefined()
    expect(await drawn(panel)).toContain('o mais inteligente pelo menor custo')
    expect(await drawn(panel)).toContain('Sempre o do chat')
    // Um nível fixa o esforço; Auto devolve a faixa inteira.
    await panel.press({ key: 'settings-effort-high' })
    expect(await drawn(panel)).toContain('Toda mensagem roda em High')
    await panel.press({ key: 'settings-model-on' })
    expect((await panel.find({ key: 'settings-model-on' }))?.props.label).toBe('Mais barato quando der (selecionado)')
    expect((await panel.find({ key: 'settings-model-off' }))?.props.label).toBe('Sempre o do chat (não selecionado)')
    expect(await drawn(panel)).toContain('Raramente compensa')
    expect(set).toEqual([])
    await panel.press({ key: 'settings-save' })
    expect(set).toContainEqual({ key: 'ipm-esforco.effortFloor', value: 'high' })
    expect(set).toContainEqual({ key: 'ipm-esforco.effortCeiling', value: 'high' })
    expect(set).toContainEqual({ key: 'ipm-esforco.modelAuto', value: 'on' })
    await panel.unmount()
    const saved = await $.ui.mount(DESK_BAND)
    expect(await drawn(saved)).toContain('Configurações salvas')
    await saved.unmount()
    await mocked.advance(3000)
    await noBand($, DESK_BAND)
  })

  test('linha Perfil no painel: pílula com Auto · Roteiro · Ideias · Geral (Vídeo só com o arquivo local); a troca manual salva', async ($, on) => {
    engine(on)
    mock.clock(on)
    const set: { key: string; value: unknown }[] = []
    on('config.set', (_$, e) => {
      set.push({ key: e.key, value: e.value })
      return { value: e.value } as never
    })
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    expect(await drawn(panel)).toContain('"key":"simple-perfil"')
    expect(await drawn(panel)).toContain('"key":"settings-perfil-pill"')
    for (const p of ['auto', 'roteiro', 'ideias', 'geral']) expect(await panel.find({ key: `settings-perfil-${p}` })).toBeDefined()
    expect(await panel.find({ key: 'settings-perfil-video' })).toBeUndefined()
    const opcoes = { 'settings-model-off': 'Sempre o do chat (selecionado)', 'settings-model-on': 'Mais barato quando der (não selecionado)',
      'settings-perfil-auto': 'Auto (selecionado)', 'settings-perfil-roteiro': 'Roteiro (não selecionado)', 'settings-perfil-ideias': 'Ideias (não selecionado)', 'settings-perfil-geral': 'Geral (não selecionado)' }
    for (const [key, label] of Object.entries(opcoes)) {
      expect(await panel.findAll({ key, type: 'Button' })).toHaveLength(1)
      const botao = await panel.find({ key })
      expect(botao?.props.label).toBe(label)
      expect(botao?.text.split('\n')).toHaveLength(2)
      expect((await panel.find({ key: `${key}-hit` }))?.props).toMatchObject({ height: 2, alignItems: 'stretch' })
    }
    // Os nomes vão dentro do SVG: não há mais camada de texto separada para desalinhar.
    expect(await drawn(panel)).not.toContain('settings-perfil-name-')
    expect(await drawn(panel)).not.toContain('settings-model-name-')
    expect(await drawn(panel)).toContain('>Roteiro</text>')
    expect(await drawn(panel)).toContain('>Sempre o do chat</text>')
    expect(await drawn(panel)).toContain('Adivinha pelo pedido e pela pasta')
    await panel.press({ key: 'settings-perfil-roteiro' })
    expect(await drawn(panel)).toContain('"label":"Roteiro (selecionado)"')
    expect(await drawn(panel)).not.toContain('"label":"Auto (selecionado)"')
    expect(await drawn(panel)).toContain('Roteiro de vídeo curto')
    expect(set).toEqual([])
    await panel.press({ key: 'settings-save' })
    expect(set).toContainEqual({ key: 'ipm-esforco.perfil', value: 'roteiro' })
    await panel.unmount()
  })

  test('painel no escuro: leva o fundo de pontos e brilhos em duas camadas', async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    expect(await drawn(panel)).toContain('"key":"settings-fundo-topo"')
    expect(await drawn(panel)).toContain('"key":"settings-fundo-base"')
    await panel.unmount()
  })

  test('painel no claro: sem o fundo escuro', { options: { appearance: 'light' } } as never, async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    expect(await drawn(panel)).not.toContain('settings-fundo-')
    await panel.unmount()
  })

  test('linha Perfil no painel: com o arquivo local, Vídeo aparece', async ($, on) => {
    engine(on, { HOME: '/casa' })
    mock.clock(on)
    on('fs.read', (_$, e) => ({ value: String(e.path) === '/casa/.claude/ipm-esforco/perfil-video.json' ? JSON.stringify({ pedidos: [], pastas: ['/proj'] }) : '' }) as never)
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    expect(await guide.find({ key: 'setup-perfil-video' })).toBeDefined()
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    expect(await panel.find({ key: 'settings-perfil-video' })).toBeDefined()
    await panel.unmount()
  })

  test('Auto in the panel opens the range again after a fixed level', { options: { judge: 'auto', effortFloor: 'medium', effortCeiling: 'medium' } } as never, async ($, on) => {
    engine(on)
    mock.clock(on)
    const set: { key: string; value: unknown }[] = []
    on('config.set', (_$, e) => {
      set.push({ key: e.key, value: e.value })
      return { value: e.value } as never
    })
    await start($, on)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    expect(await drawn(panel)).toContain('Toda mensagem roda em Medium')
    await panel.press({ key: 'settings-effort-auto' })
    await panel.press({ key: 'settings-save' })
    expect(set).toContainEqual({ key: 'ipm-esforco.effortFloor', value: 'low' })
    expect(set).toContainEqual({ key: 'ipm-esforco.effortCeiling', value: 'max' })
    await panel.unmount()
  })
})

describe('switching parts off', () => {
  test('readConfig keeps only parts that can be switched off; the judge-down alert is not among them', () => {
    expect(readConfig({ hide: 'swamp, handoff,bogus,down,progress' }).hide).toEqual(['swamp', 'handoff', 'progress'])
  })

  test('a hidden handoff button is not in the footer; a switched-off context alert does not show', { options: { hide: 'handoff,swamp' } } as never, async ($, on) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 600_000, window: 1_000_000, percent: 60 } } }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await mocked.advance(16_000)
    // Nothing above the prompt: the swamp band was the only thing to draw.
    await noBand($, DESK_BAND)
    const footer = await $.ui.mount(FOOTER)
    expect(await footer.find({ key: 'handoff' })).toBeUndefined()
    await footer.unmount()
  })
})

describe('the command file', () => {
  test('/ipm-esforco:esforco, as the app may name the command file, is answered by the mod', async ($, on) => {
    engine(on)
    mock.clock(on)
    const answer = await $.command.run({ command: 'ipm-esforco:esforco', args: 'settings' } as never)
    expect(String((answer as { text?: string }).text)).toContain('configurações do IPM Effort estão abertas')
  })
})


// The progress bar is switched off for now (hooks/progress.tsx stays for later): its rules only.
describe('progress bar rules', () => {
  const todos = (statuses: ('pending' | 'in_progress' | 'completed')[]) =>
    statuses.map((status, i) => ({ content: `Step ${i + 1}`, activeForm: `Doing step ${i + 1}`, status }))
  test('the steps: share, number and the one named', () => {
    const steps = stepsFromTodos(todos(['completed', 'in_progress', 'pending', 'pending']))
    expect(progressShare(steps)).toBe(1.5 / 4)
    expect(stepNumber(steps)).toBe(2)
    expect(currentStep(steps)?.doing).toBe('Doing step 2')
    expect(stepNumber(stepsFromTodos(todos(['completed', 'completed', 'completed'])))).toBe(3)
    expect(progressShare([])).toBe(0)
  })

  test('tasks are added, updated and deleted by id', () => {
    let steps = withTaskCreated([], '1', { subject: 'Read', activeForm: 'Reading' })
    steps = withTaskCreated(steps, '2', { subject: 'Write' })
    steps = withTaskUpdated(steps, { taskId: '1', status: 'in_progress' })
    expect(steps.map(s => [s.id, s.status, s.doing])).toEqual([['1', 'in_progress', 'Reading'], ['2', 'pending', 'Write']])
    expect(withTaskUpdated(steps, { taskId: '2', status: 'deleted' }).map(s => s.id)).toEqual(['1'])
  })

  test('a turn ends done, asking or paused; too short a list ends the bar', () => {
    const q = endsOnQuestion
    const p = (s: ('pending' | 'in_progress' | 'completed')[]) => ({ phase: 'working' as const, steps: stepsFromTodos(todos(s)) })
    expect(phaseAtTurnEnd(p(['completed', 'completed', 'completed']), { reason: 'answer', answer: 'All done.' }, q)).toBe('done')
    expect(phaseAtTurnEnd(p(['completed', 'pending', 'pending']), { reason: 'answer', answer: 'Should I go on?' }, q)).toBe('asking')
    expect(phaseAtTurnEnd(p(['completed', 'pending', 'pending']), { reason: 'aborted', answer: '' }, q)).toBe('paused')
    expect(phaseAtTurnEnd(p(['completed', 'pending']), { reason: 'answer', answer: '' }, q)).toBeNull()
  })

  test('a prompt carries an asking or paused task on and ends a finished one; slash commands change nothing', () => {
    const steps = stepsFromTodos(todos(['completed', 'pending', 'pending']))
    const said = { text: 'yes', origin: { kind: 'composer' } }
    expect(afterPrompt({ phase: 'asking', steps }, said)?.phase).toBe('working')
    expect(afterPrompt({ phase: 'paused', steps }, said)?.phase).toBe('working')
    expect(afterPrompt({ phase: 'done', steps }, said)).toBeNull()
    expect(afterPrompt({ phase: 'done', steps }, { text: '/esforco debug', origin: { kind: 'composer' } })?.phase).toBe('done')
  })

  test('where it shows, what it says, and when the judge calls a turn big', () => {
    const steps = stepsFromTodos(todos(['completed', 'in_progress', 'pending']))
    expect(progressShows({ phase: 'working', steps }, null, 'active')).toBe(true)
    expect(progressShows({ phase: 'working', steps }, null, 'resting')).toBe(false)
    expect(progressShows({ phase: 'done', steps }, null, 'active')).toBe(true)
    expect(progressShows({ phase: 'paused', steps }, null, 'resting')).toBe(true)
    expect(progressShows({ phase: 'working', steps }, 'Step 1\nStep 2\nStep 3', 'active')).toBe(false)
    expect(progressShows({ phase: 'working', steps: steps.slice(0, 2) }, null, 'active')).toBe(false)
    expect(progressTitle({ phase: 'asking', steps })).toBe('Aguardando sua resposta · etapa 2 de 3')
    expect(progressTitle({ phase: 'done', steps })).toBe('Concluído · 3 etapas')
  })

  test('Windows plays the chime with PowerShell; elsewhere the app plays it', () => {
    const argv = soundArgv('C:\\Users\\x\\plugins\\ipm-esforco', 'sounds/done.wav')
    expect(argv?.[0]).toBe('powershell.exe')
    expect(argv?.join(' ')).toContain("SoundPlayer 'C:\\Users\\x\\plugins\\ipm-esforco\\sounds\\done.wav'")
    expect(soundArgv('/Users/x/.claude/plugins/ipm-esforco', 'sounds/done.wav')).toBeNull()
  })

})

describe('terminal art', () => {
  test('a frame is 16 by 2 cells of ▀, faded in from the left', () => {
    // 32 cells of three 4-byte words: 384 bytes, 512 base64 characters.
    expect(artFrame('swamp', 0)).toHaveLength(512)
    for (const kind of ['cold', 'swamp', 'hot', 'down', 'brand', 'calm', 'compacting', 'done'] as const) {
      expect(artPixel(kind, 3, 0, 1)).toBe(artPixel(kind, 9, 0, 1))
    }
  })

  test('moving kinds change over time; still ones do not', () => {
    const frames = (kind: Parameters<typeof artFrame>[0]) => new Set(Array.from({ length: 30 }, (_, t) => artFrame(kind, t))).size
    for (const kind of MOVING) expect(frames(kind)).toBeGreaterThan(1)
    expect(frames('brand')).toBe(1)
    expect(frames('calm')).toBe(1)
    expect(frames('done')).toBe(1)
  })
})

describe('terminal bands', () => {
  const start = async ($: Engine, on: On) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'terminal', isInteractive: true } as never)
  }
  const at = (columns: number) =>
    ({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND, props: { ...BAND.props, bodyColumns: columns, maxRows: 14 } }) as never

  for (const kind of ['swamp', 'cold', 'hot', 'down'] as const) {
    test(`${kind}: art on the right when wide, none at 80 columns; the effort row stays under it`, async ($, on) => {
      engine(on)
      mock.clock(on)
      await start($, on)
      const guide = await $.ui.mount(at(120))
      await guide.press({ key: 'setup-close' })
      await guide.unmount()
      await $.command.run({ command: 'esforco', args: kind } as never)
      const wide = await $.ui.mount(at(120))
      const text = await drawn(wide)
      expect(text).toContain('"type":"Raster"')
      expect(text).toContain('"children":["Esforço"]')
      await wide.unmount()
      const narrow = await $.ui.mount(at(80))
      const small = await drawn(narrow)
      expect(small).not.toContain('"type":"Raster"')
      expect(small).toContain('"children":["Esforço"]')
      await narrow.unmount()
    })
  }

  test('Settings in a narrow terminal: the one page keeps its text, the header wraps, the bug link copies', async ($, on) => {
    engine(on)
    mock.clock(on)
    on('fs.read', (_$, e) => ({
      value: String(e.path).endsWith('plugin.json') ? JSON.stringify({ version: '0.2.0+teste&local' }) : '',
    } as never))
    const copied: string[] = []
    on('ui.copy', (_$, e) => {
      copied.push(e.text)
      return { value: { isCopied: true } } as never
    })
    await start($, on)
    const guide = await $.ui.mount(at(36))
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const panel = await $.ui.mount(at(36))
    const text = await drawn(panel)
    // No blank buttons laid over anything: a terminal paints their spaces over the text.
    expect(text).not.toContain(' '.repeat(40))
    expect(text).toContain('Esforço')
    // Title and buttons are in the flow, so a narrow window wraps them instead of drawing one over the other.
    expect(text).not.toMatch(/"key":"settings-(title|actions)"[^}]*"position":"absolute"/)
    expect(text).not.toContain('"href"')
    expect(await panel.find({ key: 'settings-bug' })).toBeUndefined()
    expect(text).not.toContain('Reportar um bug')
    // No terminal, os pontinhos: ◉ no escolhido, ○ nos outros, um clique escolhe.
    await panel.press({ key: 'settings-effort-low' })
    expect(await drawn(panel)).toContain('alterações por salvar')
    expect(JSON.stringify(await panel.find({ key: 'settings-effort-low' }))).toContain('◉ Low')
    expect(JSON.stringify(await panel.find({ key: 'settings-effort-auto' }))).toContain('○ Auto')
    await panel.unmount()
  })
})

describe('dashboard', () => {
  const DASH = { options: { layout: 'default' } } as never
  const start = async ($: Engine, on: On, surface: 'desktop' | 'terminal' = 'desktop') => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface, isInteractive: true } as never)
  }
  const closeSetup = async ($: Engine, band: unknown) => {
    const guide = await $.ui.mount(band as never)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
  }

  test('cache-aware routing, live through the hooks: a cold Sonnet is skipped on a big warm Opus chat, Haiku moves, a cold chat moves, and a routed reply leaves the countdown alone', { options: { modelAuto: 'on' } } as never, async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 100_000, window: 1_000_000, percent: 10 } } }) as never)
    let verdict = '{"model":"opus","effort":"high","why":"big refactor"}'
    on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: USAGE } }))
    const sent: string[] = []
    const used = { input_tokens: 5, output_tokens: 40, cache_read_input_tokens: 90_000, cache_creation_input_tokens: 10_000, cache_creation: { ephemeral_1h_input_tokens: 10_000 } }
    on('turn.step', async function* (_$, e) {
      sent.push(e.model)
      return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: used } as never
    })
    await start($, on)
    await closeSetup($, DESK_BAND)
    await mocked.advance(16_000)
    const ask = async (v: string, text: string) => {
      verdict = v
      await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
      await step($)
    }
    const cacheLine = async () => String((await $.command.run({ command: 'esforco', args: 'debug' })).text).split(' | ').find(l => l.startsWith('cache:')) ?? ''
    // A hard prompt on the chat's own model warms the Opus cache.
    await ask('{"model":"opus","effort":"high","why":"big refactor"}', 'refactor the whole auth layer')
    expect(sent.at(-1)).toBe('claude-opus-5-6')
    // Sonnet has never answered: its cache is cold, and writing 100k tokens there costs more than reading them on Opus.
    await ask('{"model":"sonnet","effort":"low","why":"small fix"}', 'rename this variable to userId')
    expect(sent.at(-1)).toBe('claude-opus-5-6')
    // A cold Haiku loses to a warm Opus read as well, whatever the size of the chat.
    await mocked.advance(30 * 60_000)
    await ask('{"model":"haiku","effort":"low","why":"lookup"}', 'what is the folder called')
    expect(sent.at(-1)).toBe('claude-opus-5-6')
    // An hour and more on, the Opus cache is cold too: staying would write it all again, so Sonnet is worth it now.
    await mocked.advance(61 * 60_000)
    await ask('{"model":"sonnet","effort":"low","why":"small fix"}', 'add a log line here')
    expect(sent.at(-1)).toBe('claude-sonnet-5-6')
    // Opus warm again, Sonnet warm from the last reply: the switch reads a warm cache and goes ahead.
    await ask('{"model":"opus","effort":"high","why":"hard"}', 'debug the race in the queue')
    expect(sent.at(-1)).toBe('claude-opus-5-6')
    await ask('{"model":"sonnet","effort":"low","why":"small fix"}', 'fix the typo in the log line')
    expect(sent.at(-1)).toBe('claude-sonnet-5-6')
    // Twenty minutes on, a routed reply from the warm Sonnet must not restart the chat's countdown: Opus is still 40 min out.
    await mocked.advance(20 * 60_000)
    await ask('{"model":"sonnet","effort":"low","why":"small fix"}', 'fix another typo in the log line')
    expect(sent.at(-1)).toBe('claude-sonnet-5-6')
    expect(await cacheLine()).toContain('40 min restantes')
  })

  test('looksLikeRedo: a correction after a cheaper answer, not a thank-you or a new task', () => {
    for (const yes of ["no, that's wrong", 'Nope. still fails on line 3', 'wrong, it is the other file', "that doesn't work", 'still broken', 'try again please', 'funkar inte', 'fel, det ska vara src', 'inte rätt', "it still doesn't compile"])
      expect(looksLikeRedo(yes)).toBe(true)
    for (const no of ['no problem, thanks', 'nothing else to fix', 'now add a test for it', 'looks right, ship it', 'what does this function do', 'normal', 'felsök det här', 'ok'])
      expect(looksLikeRedo(no)).toBe(false)
  })

  test('a redone cheaper answer: the retry and the next prompts stay on the chat model, and stats count it', { options: { modelAuto: 'on' } } as never, async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 100_000, window: 1_000_000, percent: 10 } } }) as never)
    let verdict = '{"model":"opus","effort":"high","why":"big refactor"}'
    on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: USAGE } }))
    const sent: string[] = []
    const used = { input_tokens: 5, output_tokens: 40, cache_read_input_tokens: 90_000, cache_creation_input_tokens: 10_000, cache_creation: { ephemeral_1h_input_tokens: 10_000 } }
    on('turn.step', async function* (_$, e) {
      sent.push(e.model)
      return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: used } as never
    })
    await start($, on)
    await closeSetup($, DESK_BAND)
    await mocked.advance(16_000)
    const HAIKU = '{"model":"haiku","effort":"low","why":"lookup"}'
    const ask = async (v: string, text: string) => {
      verdict = v
      await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
      await step($)
    }
    await ask('{"model":"opus","effort":"high","why":"big refactor"}', 'refactor the whole auth layer')
    // Once the Opus cache has gone cold, a Haiku move is cheaper than writing it all again.
    await mocked.advance(61 * 60_000)
    await ask(HAIKU, 'what is the folder called')
    expect(sent.at(-1)).toBe('claude-haiku-5-5')
    // The person says it was wrong: the retry runs on Opus, and so do the next ones, though the judge still says Haiku.
    await ask(HAIKU, "no that's wrong, it is the src folder")
    expect(sent.at(-1)).toBe('claude-opus-5-6')
    for (let i = 1; i < REDO_STAY_PROMPTS; i++) {
      await ask(HAIKU, `which file holds the config number ${i}`)
      expect(sent.at(-1)).toBe('claude-opus-5-6')
    }
    await ask(HAIKU, 'what is the folder for the tests')
    expect(sent.at(-1)).toBe('claude-haiku-5-5')
    const stats = String((await $.command.run({ command: 'esforco', args: 'stats' })).text)
    expect(stats).toContain('Modelo mais barato: 2 prompts rebaixados, 1 refeito (50 %)')
  })

  test('light appearance: surfaces come out pale, text reads on them, alpha and hue are kept', () => {
    const lum = (hex: string) => {
      const n = parseInt(hex.slice(1, 7), 16)
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
      return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255)
    }
    const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
    // Edges stay a visible step darker than the panels they frame.
    for (const edge of ['#2a2a2f', '#4a3f80']) expect(lum(lightHex(edge, 'surface'))).toBeGreaterThan(0.45)
    for (const dark of ['#141416', '#15121f', '#0e1820', '#111710', '#1a110c', '#0f1c15']) {
      const pale = lightHex(dark, 'surface')
      expect(lum(pale)).toBeGreaterThan(0.6)
    }
    const surfaces = ['#141416', '#15121f', '#0e1820', '#111710', '#1a110c', '#0f1c15', '#12141b'].map(h => lightHex(h, 'surface'))
    for (const text of ['#d4d4d8', '#8b8b93', '#a79cf7', '#7c6cf0', '#7cc4ff', '#a7c98f', '#f08a3c', '#7fe0a4', '#ffffff', '#6b6b73', '#e0a33a', '#e5534b'])
      for (const bg of surfaces) expect(contrast(lightHex(text, 'text'), bg)).toBeGreaterThanOrEqual(4.5)
    // Main text stays darker than dim text, and a colour stays its hue.
    expect(lum(lightHex('#d4d4d8', 'text'))).toBeLessThan(lum(lightHex('#8b8b93', 'text')))
    expect(lightHex('#7fe0a4', 'text')).toMatch(/^#[0-9a-f]{2}[0-9a-f]{2}[0-9a-f]{2}$/)
    const green = parseInt(lightHex('#7fe0a4', 'text').slice(3, 5), 16)
    const red = parseInt(lightHex('#7fe0a4', 'text').slice(1, 3), 16)
    expect(green).toBeGreaterThan(red)
    expect(lightHex('#14141680', 'surface').endsWith('80')).toBe(true)
  })

  test('light appearance: Box, Text and Button props are turned, hover too; dark leaves the apps own parts alone', () => {
    const Box = (p: Record<string, unknown>) => p
    const Text = (p: Record<string, unknown>) => p
    const Button = (p: Record<string, unknown>) => p
    const els = { Box, Text, Button, Svg: (p: Record<string, unknown>) => p }
    expect(themedEls(els).Box).toBe(Box)
    try {
      setLight(true)
      const lit = themedEls(els) as typeof els
      expect(lit.Box).not.toBe(Box)
      const box = lit.Box({ backgroundColor: '#141416', borderColor: '#2a2a2f', hover: { backgroundColor: '#1c1c20' }, flexDirection: 'row' })
      expect(box.backgroundColor).toBe(lightHex('#141416', 'surface'))
      expect(box.borderColor).toBe(lightHex('#2a2a2f', 'surface'))
      expect((box.hover as { backgroundColor: string }).backgroundColor).toBe(lightHex('#1c1c20', 'surface'))
      expect(box.flexDirection).toBe('row')
      expect(lit.Text({ color: '#d4d4d8', bold: true }).color).toBe(lightHex('#d4d4d8', 'text'))
      expect(lit.Text({ color: 'red' }).color).toBe('red')
      expect(lit.Button({ hover: { backgroundColor: '#00000000' } }).hover).toEqual({ backgroundColor: lightHex('#00000000', 'surface') })
      expect(lightProps({ color: '#fff' }).color).toBe('#fff')
    } finally {
      setLight(false)
    }
    expect(isLight()).toBe(false)
  })

  test('light appearance: drawn art turns pale, with the sparkles still petals in rose', () => {
    const art = '<svg><style>.sp{fill:#fff}</style><rect fill="#15121f" width="9" height="9"/><rect fill="#7c6cf0" width="9" height="9"/><path class="sp" style="transform-origin:168px 8px;animation-duration:4.2s;animation-delay:0.3s" d="M168 6.4 L168.34 7.66 Z"/></svg>'
    try {
      setLight(true)
      const violet = tint(art)
      expect(violet).not.toContain('#15121f')
      expect(violet).toContain(lightHex('#15121f'))
      expect(violet).toContain('class="sp"')
      setTheme('rose')
      const rose = tint(art)
      expect(rose).toContain('class="pt"')
      expect(rose).not.toContain('#ffb3cf')
    } finally {
      setTheme('violet')
      setLight(false)
    }
  })

  test('light appearance, set in the settings: the band is drawn pale', { options: { layout: 'default', appearance: 'light' } } as never, async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    await closeSetup($, DESK_BAND)
    const band = await $.ui.mount(DESK_BAND)
    const text = await drawn(band)
    expect(text).toContain(lightHex(BARRAS[BARRA_IPM].fundo, 'surface'))
    expect(text).not.toContain(`"backgroundColor":"${BARRAS[BARRA_IPM].fundo}"`)
    await band.unmount()
  })

  test("auto appearance follows Claude Code's own theme row: light turns it pale, dark turns it back", { options: { layout: 'default' } } as never, async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    let claudeTheme = 'light'
    on('config.list', () => ({ value: [{ key: 'theme', label: 'Theme', kind: 'choice', value: claudeTheme, provider: { kind: 'engine' }, isLocked: false }] }) as never)
    await start($, on)
    await closeSetup($, DESK_BAND)
    // The first draw reads the row; the redraw it asks for is pale.
    let band = await $.ui.mount(DESK_BAND)
    await band.unmount()
    await mocked.advance(100)
    band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain(lightHex(BARRAS[BARRA_IPM].fundo, 'surface'))
    await band.unmount()
    // Claude Code goes dark: within a few seconds the panels follow.
    claudeTheme = 'dark'
    await mocked.advance(5000)
    band = await $.ui.mount(DESK_BAND)
    await band.unmount()
    await mocked.advance(100)
    band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain(`"backgroundColor":"${BARRAS[BARRA_IPM].fundo}"`)
    await band.unmount()
  })

  test('a new chat: Low picked by hand in another chat does not beat the effort the app is on when the first prompt goes', async ($, on) => {
    engine(on)
    mock.clock(on)
    on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
    on('prompt.fill', () => ({ isFilled: true }) as never)
    const sent = recordSteps(on)
    await start($, on)
    await closeSetup($, DESK_BAND)
    // The other chat: Low picked by hand in IPM Effort, so Auto went off and the pick is kept for the next chat.
    const rows = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND } as never)
    await rows.press({ key: 'e-low' })
    await rows.unmount()
    // A new chat starts from that; the person sets the app to Extra before the first prompt goes.
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    await $.prompt.submit({ text: 'plan the architecture of the trainer', wait: false, origin: { kind: 'composer' } })
    await step($, 'xhigh')
    expect(sent.at(-1)!.effort).toBe('xhigh')
  })

  test('picking an effort in the app turns Auto off and says so', async ($, on) => {
    engine(on)
    const said: string[] = []
    on('ui.toast', (_$, e) => {
      said.push(String((e as { text?: string }).text ?? e))
      return { value: undefined } as never
    })
    const sent = recordSteps(on)
    await step($, 'high')
    await step($, 'low')
    expect(sent.at(-1)!.effort).toBe('low')
    expect(said.join(' ')).toContain('Auto desligado. Você escolheu Low')
    expect(String((await $.command.run({ command: 'esforco', args: 'auto' })).text)).toContain('Auto ligado')
  })

  test('/esforco debug says what the app asked for and what was sent', async ($, on) => {
    engine(on)
    const sent = recordSteps(on)
    const debug = async () => String((await $.command.run({ command: 'esforco', args: 'debug' })).text)
    expect(await debug()).toContain('última requisição: nenhuma')
    await $.command.run({ command: 'esforco', args: 'auto' })
    await step($, 'xhigh')
    expect(sent.at(-1)!.effort).toBe('xhigh')
    expect(await debug()).toContain('última requisição: aplicativo pediu claude-opus-5-6 em xhigh, enviou claude-opus-5-6 em xhigh (sem alteração)')
    // The model that ran is also on a line of its own.
    expect((await debug()).split(String.fromCharCode(10)).at(-1)).toBe('modelo usado: claude-opus-5-6 em xhigh')
  })

  test('a thank-you after a cheaper answer is not a redo', { options: { modelAuto: 'on' } } as never, async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 100_000, window: 1_000_000, percent: 10 } } }) as never)
    let verdict = '{"model":"opus","effort":"high","why":"big refactor"}'
    on('model.complete', () => ({ value: { isAnswered: true as const, text: verdict, usage: USAGE } }))
    const sent: string[] = []
    const used = { input_tokens: 5, output_tokens: 40, cache_read_input_tokens: 90_000, cache_creation_input_tokens: 10_000, cache_creation: { ephemeral_1h_input_tokens: 10_000 } }
    on('turn.step', async function* (_$, e) {
      sent.push(e.model)
      return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: used } as never
    })
    await start($, on)
    await closeSetup($, DESK_BAND)
    await mocked.advance(16_000)
    const HAIKU = '{"model":"haiku","effort":"low","why":"lookup"}'
    const ask = async (v: string, text: string) => {
      verdict = v
      await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
      await step($)
    }
    await ask('{"model":"opus","effort":"high","why":"big refactor"}', 'refactor the whole auth layer')
    await mocked.advance(61 * 60_000)
    await ask(HAIKU, 'what is the folder called')
    await ask(HAIKU, 'no problem, now what is the tests folder called')
    expect(sent.at(-1)).toBe('claude-haiku-5-5')
    expect(String((await $.command.run({ command: 'esforco', args: 'stats' })).text)).toContain('0 refeitos')
  })

  test('the bench report says whether low confidence predicts a miss, and which models the judges picked', () => {
    const cases = [
      { id: 'a', kind: 'k', current: { model: 'sonnet', effort: 'medium', why: '', by: 'manual' }, message: 'x', ok: ['low'] },
      { id: 'b', kind: 'k', current: { model: 'sonnet', effort: 'medium', why: '', by: 'manual' }, message: 'y', ok: ['high'] },
      { id: 'c', kind: 'k', current: { model: 'sonnet', effort: 'medium', why: '', by: 'manual' }, message: 'z', ok: ['medium'] },
    ] as never
    const report = benchReport(cases, [
      { id: 'a', judge: 'haiku', effort: 'low', sure: 0.95, model: 'haiku', ms: 1, tokens: 1 },
      { id: 'b', judge: 'haiku', effort: 'low', sure: 0.5, model: 'sonnet', ms: 1, tokens: 1 },
      { id: 'c', judge: 'haiku', effort: 'medium', sure: 0.9, model: 'sonnet', ms: 1, tokens: 1 },
    ] as never)
    expect(report).toContain('| haiku (3 com pontuação) | 93% | 50% | 1 de 1 | 1 de 1 | 1 | 1 |')
    expect(report).toContain('| haiku | 1 | 2 | 0 | 0 |')
  })

  test("its lines: the effort, cache and context; the judge's reason and the last reply", () => {
    const base = { auto: true, paused: false, judging: false, effort: 'medium' as const, cacheNow: 42, contextPercent: 18, reason: 'Haiku: ajuste simples', last: null }
    expect(dashboardLines(base).head).toBe(`✦ Medium · cache ${cacheLabel(42)} · 18% do contexto`)
    expect(dashboardLines(base).detail).toBe('Haiku: ajuste simples')
    expect(dashboardLines({ ...base, last: { cost: 42_000, ms: 38_200 } }).detail).toBe('Haiku: ajuste simples · última resposta ≈42.0k tokens · 38s')
    expect(dashboardLines({ ...base, auto: false }).head).toBe(`✦ Desligado · cache ${cacheLabel(42)} · 18% do contexto`)
    expect(dashboardLines({ ...base, cacheNow: null, contextPercent: null }).head).toBe('✦ Medium')
    expect(weighted({ input_tokens: 10, output_tokens: 2, cache_read_input_tokens: 1000, cache_creation_input_tokens: 4 })).toBe(10 + 10 + 50 + 5)
  })

  test('the effort word and the figures after it are drawn apart, so the figures can be cut and the word stays whole', () => {
    const base = { auto: true, paused: false, judging: false, effort: 'low' as const, cacheNow: 42, contextPercent: null, reason: '', last: null }
    expect(dashboardLines(base).what).toBe('Low')
    expect(dashboardLines(base).rest).toBe(` · cache ${cacheLabel(42)}`)
    expect(dashboardLines({ ...base, cacheNow: null }).rest).toBe('')
  })

  test('a new effort glows violet, then turns the band white in one redraw', () => {
    expect(flashColor(0)).toBe('#9b7bff')
    expect(flashColor(999)).toBe('#9b7bff')
    expect(new Set([1000, 1160, 1320, 1480, 1640].map(flashColor)).size).toBe(5)
    expect(flashColor(1400)).not.toBe('#9b7bff')
    expect(flashColor(1400)).not.toBe('#d4d4d8')
    expect(flashColor(null)).toBe('#d4d4d8')
    expect(flashColor(1800)).toBe('#d4d4d8')
  })

  test('desktop: Auto switched off does not light the word up: it turns Off in white', DASH, async ($, on) => {
    engine(on)
    mock.clock(on)
    on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
    on('prompt.fill', () => ({ isFilled: true }) as never)
    await start($, on)
    await closeSetup($, DESK_BAND)
    const first = await $.ui.mount(DESK_BAND)
    await first.unmount()
    // Picking an effort by hand turns Auto off, so the word becomes Off: the switch says so, no flash.
    const rows = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    await rows.press({ key: 'e-low' })
    await rows.unmount()
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain(`"color":"${BARRAS[BARRA_IPM].texto}","bold":true,"weight":"semibold"},"children":["Desligado"]`)
    await band.unmount()
  })

  test("desktop: the band above the prompt at rest, with Auto, Handoff and settings; the footer is the app's own", DASH, async ($, on) => {
    engine(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 180_000, window: 1_000_000, percent: 18 } } }) as never)
    await start($, on)
    await closeSetup($, DESK_BAND)
    await mocked.advance(16_000)
    const band = await $.ui.mount(DESK_BAND)
    // The context as a ring and a figure, as the swamp band shows it.
    expect(await band.find({ key: 'dash-ring' })).toBeDefined()
    expect(await drawn(band)).toContain('"children":["18%"]')
    expect(await band.find({ key: 'dash-auto' })).toBeDefined()
    expect(await band.find({ key: 'dash-settings' })).toBeDefined()
    // A drawn icon on desktop, not the word.
    expect(await band.find({ key: 'dash-settings-icon' })).toBeDefined()
    expect(await drawn(band)).not.toContain('"label":"Settings"')
    // The mark stands in for the ✦ on desktop.
    expect(await band.find({ key: 'dash-mark' })).toBeDefined()
    await band.press({ key: 'dash-auto' })
    expect(await drawn(band)).toContain('Auto desligado')
    // One button: Compact on a fresh chat. It opens the compact card, which can switch to Handoff.
    await band.press({ key: 'dash-handoff' })
    expect(await drawn(band)).toContain('compact-bar')
    await band.press({ key: 'compact-to-handoff' })
    expect(await drawn(band)).toContain('⇥ Handoff')
    await band.unmount()
    await noBand($, FOOTER)
  })

  test('Handoff button set to always: Handoff from the start, calm, no glow, with Compact beside it', { options: { layout: 'default', handoffButton: 'always' } } as never, async ($, on) => {
    engine(on)
    recordSteps(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 100_000, window: 1_000_000, percent: 10 } } }) as never)
    await start($, on)
    await closeSetup($, DESK_BAND)
    await mocked.advance(16_000)
    const band = await $.ui.mount(DESK_BAND)
    expect(await band.find({ key: 'dash-handoff' })).toBeDefined()
    expect(await band.find({ key: 'dash-glow' })).toBeUndefined()
    expect(await band.find({ key: 'dash-handoff-h' })).toBeUndefined()
    const text = await drawn(band)
    expect(text).toContain('Handoff')
    // Compact stays beside it as quiet text, so both are a press away.
    expect(await band.find({ key: 'dash-compact' })).toBeDefined()
    await band.unmount()
  })

  test('readConfig keeps handoffButton to advised or always', () => {
    expect(readConfig({}).handoffButton).toBe('advised')
    expect(readConfig({ handoffButton: 'always' }).handoffButton).toBe('always')
    expect(readConfig({ handoffButton: 'sometimes' }).handoffButton).toBe('advised')
  })

  test('one button: Compact until the Haiku check says a handoff would suit; then Handoff, lit, with the reason', DASH, async ($, on) => {
    engine(on)
    recordSteps(on)
    const mocked = mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 400_000, window: 1_000_000, percent: 40 } } }) as never)
    let handoff: string | null = null
    const systems: string[] = []
    on('model.complete', (_$, e) => {
      systems.push(String((e as { system?: string }).system ?? '').slice(0, 30))
      const text = String((e as { system?: string }).system ?? '').includes('decide whether the person should hand off')
        ? JSON.stringify({ handoff })
        : '{"model":"opus","effort":"high","why":"big refactor"}'
      return { value: { isAnswered: true as const, text, usage: USAGE } }
    })
    await start($, on)
    await closeSetup($, DESK_BAND)
    await mocked.advance(16_000)
    // A fairly full chat, no advice: no glow, no H key, one button, and it says Compact.
    let band = await $.ui.mount(DESK_BAND)
    expect(await band.find({ key: 'dash-handoff' })).toBeDefined()
    expect(await band.find({ key: 'dash-compact' })).toBeUndefined()
    expect(await band.find({ key: 'dash-handoff-h' })).toBeUndefined()
    expect(await band.find({ key: 'dash-glow' })).toBeUndefined()
    expect(await drawn(band)).toContain('Compactar')
    await band.unmount()
    // The check runs every second message from 30%. Haiku says a handoff would suit.
    handoff = 'Task done, new topic'
    await $.prompt.submit({ text: 'completely different: help me plan a trip to Lisbon', wait: false, origin: { kind: 'composer' } })
    await step($)
    await $.prompt.submit({ text: 'and which neighbourhood should I stay in for the first night', wait: false, origin: { kind: 'composer' } })
    await step($)
    band = await $.ui.mount(DESK_BAND)
    expect((await band.find({ key: 'dash-handoff-h' }))?.props).toMatchObject({ hotkey: 'h' })
    // A barra lisa do tema IPM não tem brilho nem arte; nas outras, o brilho acende atrás do Handoff.
    if (BARRAS[BARRA_IPM].semArte) {
      expect(await band.find({ key: 'dash-glow' })).toBeUndefined()
      expect(await band.find({ key: 'dash-art' })).toBeUndefined()
    } else expect(await band.find({ key: 'dash-glow' })).toBeDefined()
    expect(await drawn(band)).toContain('Um handoff cairia bem: Task done, new topic')
    await band.unmount()
    // A later check that says no clears it again.
    handoff = null
    await $.prompt.submit({ text: 'now make the Lisbon plan a three day one with a budget', wait: false, origin: { kind: 'composer' } })
    await step($)
    await $.prompt.submit({ text: 'add the cost of the tram tickets to the budget as well', wait: false, origin: { kind: 'composer' } })
    await step($)
    band = await $.ui.mount(DESK_BAND)
    expect(await band.find({ key: 'dash-glow' })).toBeUndefined()
    expect(await drawn(band)).not.toContain('Um handoff cairia bem')
    await band.unmount()
  })

  test('the handoff check reads the purpose, the trail, the last reply, the fill and the cache; an unclear answer is no', () => {
    const messages = [
      { role: 'user', text: 'build the settings page' },
      { role: 'assistant', text: 'done, anything else?' },
      { role: 'user', text: 'also fix the footer' },
      { role: 'assistant', text: 'footer fixed' },
    ]
    const text = handoffEvidence(messages, 'plan a trip to Lisbon', 42, true)
    expect(text).toContain('build the settings page')
    expect(text).toContain('footer fixed')
    expect(text).toContain('plan a trip to Lisbon')
    expect(text).toContain('42%')
    expect(text).toContain('cache is cold')
    expect(parseHandoffAnswer('{"handoff":"Task done"}')).toBe('Task done')
    expect(parseHandoffAnswer('{"handoff":null}')).toBeNull()
    expect(parseHandoffAnswer('{"handoff":"  "}')).toBeNull()
    expect(parseHandoffAnswer('maybe')).toBeNull()
  })

  test('parseVerdict keeps only a real handoff reason', () => {
    const base = '"model":"opus","effort":"high","why":"x"'
    expect(parseVerdict(`{${base},"handoff":"Task done"}`)?.handoff).toBe('Task done')
    expect(parseVerdict(`{${base},"handoff":"   "}`)?.handoff).toBeUndefined()
    expect(parseVerdict(`{${base},"handoff":false}`)?.handoff).toBeUndefined()
    expect(parseVerdict(`{${base}}`)?.handoff).toBeUndefined()
  })

  test('the Handoff glow steps up every 10% from 30%', () => {
    expect([0, 29, 30, 39, 40, 55, 69, 70, 95].map(handoffGlowStep)).toEqual([0, 0, 1, 1, 2, 3, 4, 5, 5])
  })

  test("an alert takes the dashboard's place, and the dashboard comes back after it", DASH, async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    await closeSetup($, DESK_BAND)
    await $.command.run({ command: 'esforco', args: 'hot' } as never)
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain('Limite quase no fim')
    expect(await band.find({ key: 'dash-auto' })).toBeUndefined()
    await band.press({ key: 'hot-close' })
    expect(await band.find({ key: 'dash-auto' })).toBeDefined()
    await band.unmount()
  })

  test('terminal: the same band with the effort row under it', DASH, async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on, 'terminal')
    const at = { plugin: 'ipm-esforco', surface: 'terminal', ...BAND, props: { ...BAND.props, bodyColumns: 120, maxRows: 14 } } as never
    await closeSetup($, at)
    const band = await $.ui.mount(at)
    const text = await drawn(band)
    // Auto is switched in the bar, not twice: the effort row under it drops its own.
    const before = (await band.find({ key: 'dash-auto' }))?.text
    expect(before).toContain('Auto')
    expect(await band.find({ key: 'auto' })).toBeUndefined()
    await band.press({ key: 'dash-auto' })
    expect((await band.find({ key: 'dash-auto' }))?.text).not.toBe(before)
    expect(await band.find({ key: 'dash-handoff' })).toBeDefined()
    expect(text).toContain('"children":["Esforço"]')
    // No still sparkles at rest: 16 by 4 pixels of them read as noise in a terminal.
    expect(text).not.toContain('"type":"Raster"')
    await band.unmount()
  })

  test("the minimal look draws no band and keeps the footer's buttons", { options: { layout: 'minimal' } } as never, async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    await closeSetup($, DESK_BAND)
    await noBand($, DESK_BAND)
    const footer = await $.ui.mount(FOOTER)
    expect(await footer.find({ key: 'auto' })).toBeDefined()
    await footer.unmount()
  })
})

describe('a chat opened again', () => {
  const start = async ($: Engine, on: On) => {
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    on('classic.SessionStart', () => ({}) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
  }
  const closeSetup = async ($: Engine) => {
    const guide = await $.ui.mount(DESK_BAND)
    await guide.press({ key: 'setup-close' })
    await guide.unmount()
  }

  // fork pt: hooks classic.* removidos
  test.skip('two hours after its last response: the cache shows cold at once', async ($, on) => {
    engine(on)
    on('session.usage', () => ({ value: { context: { tokens: 500_000, window: 1_000_000, percent: 50 } } }) as never)
    mock.clock(on)
    await start($, on)
    await closeSetup($)
    await $.classic.SessionStart({ source: 'resume', seconds_since_last_response: 7200, prompt_cache_likely_expired: true } as never)
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toContain('O chat esfriou')
    await band.unmount()
  })

  test('a small chat that went cold shows no band: rereading it costs too little', async ($, on) => {
    engine(on)
    mock.clock(on)
    on('session.usage', () => ({ value: { context: { tokens: 30_000, window: 1_000_000, percent: 3 } } }) as never)
    await start($, on)
    await closeSetup($)
    await $.classic.SessionStart({ source: 'resume', seconds_since_last_response: 7200, prompt_cache_likely_expired: true } as never)
    await noBand($, DESK_BAND)
  })

  // fork pt: hooks classic.* removidos
  test.skip('ten minutes after: the countdown goes on from where it was, no cold band', async ($, on) => {
    engine(on)
    mock.clock(on)
    await start($, on)
    await closeSetup($)
    await $.classic.SessionStart({ source: 'resume', seconds_since_last_response: 600, prompt_cache_likely_expired: false } as never)
    await noBand($, DESK_BAND)
    const footer = await $.ui.mount(FOOTER)
    expect(await drawn(footer)).toMatch(/"(49|50)m"/)
    await footer.unmount()
  })
})

describe('handoff look', () => {
  test('no box at 0%, the grey box at 15%, white at 30% where the glow starts, a step each percent', () => {
    expect(handoffLook(0).opacity).toBe(0)
    expect(handoffLook(15)).toMatchObject({ opacity: 1, fill: '#2b2b2f' })
    expect(handoffLook(30)).toMatchObject({ fill: '#ececf0', label: '#141416' })
    expect(handoffLook(80)).toEqual(handoffLook(30))
    expect(new Set(Array.from({ length: 31 }, (_, p) => JSON.stringify(handoffLook(p)))).size).toBe(31)
  })
})

describe('a message typed while a turn runs', () => {
  /** The judge answers with whatever `says.effort` holds at the time. */
  function judgeSaysNow(on: On, says: { effort: string }) {
    const asked: string[] = []
    on('model.complete', (_$, e) => {
      asked.push(e.prompt)
      return { value: { isAnswered: true as const, text: `{"model":"opus","effort":"${says.effort}","why":"x"}`, usage: USAGE } }
    })
    return asked
  }
  /** One request of turn `turnId` at request `index`. */
  async function stepOf($: Engine, turnId: string, index: number) {
    for await (const _ of $.turn.step({ turnId, index, model: 'claude-opus-5-6', effort: 'high', messageCount: 1 })) {
      // drain
    }
  }

  test('a lower verdict never lowers the running turn; it takes the next one', async ($, on) => {
    engine(on)
    const says = { effort: 'high' }
    const asked = judgeSaysNow(on, says)
    const sent = recordSteps(on)
    mock.clock(on)
    on('turn.complete', () => ({ text: '' }) as never)

    await $.prompt.submit({ text: 'refactor the whole auth module across the app', wait: false, origin: { kind: 'composer' } })
    await stepOf($, 't1', 0)
    says.effort = 'low'
    await $.prompt.submit({ text: 'also rename the helper you made', wait: false, turnId: 't1', origin: { kind: 'composer' } } as never)
    await stepOf($, 't1', 1)
    await $.turn.complete({ turnId: 't1', answer: '', durationMs: 1, isAborted: false, reason: 'completed' } as never)
    await stepOf($, 't2', 0)

    expect(asked.length).toBe(2)
    // The judge is told the message came in while the task ran.
    expect(asked[1]).toContain('still working')
    expect(sent.map(s => s.effort)).toEqual(['high', 'high', 'low'])
  })

  test('a higher verdict raises the running turn at once', async ($, on) => {
    engine(on)
    const says = { effort: 'low' }
    judgeSaysNow(on, says)
    const sent = recordSteps(on)

    await $.prompt.submit({ text: 'fix the typo in the readme', wait: false, origin: { kind: 'composer' } })
    await stepOf($, 't1', 0)
    says.effort = 'high'
    await $.prompt.submit({ text: 'actually go through every doc and fix them all', wait: false, turnId: 't1', origin: { kind: 'composer' } } as never)
    await stepOf($, 't1', 1)

    expect(sent.map(s => s.effort)).toEqual(['low', 'high'])
  })

  test('Auto switched off or on mid-turn leaves the running turn at its effort', async ($, on) => {
    engine(on)
    const says = { effort: 'high' }
    judgeSaysNow(on, says)
    const sent = recordSteps(on)
    const auto = () => $.command.run({ command: 'esforco', args: 'auto' })

    await $.prompt.submit({ text: 'refactor the whole auth module across the app', wait: false, origin: { kind: 'composer' } })
    await stepOf($, 't1', 0)
    expect(String((await auto()).text)).toContain('Auto desligado')
    await stepOf($, 't1', 1)
    expect(String((await auto()).text)).toContain('Auto ligado')
    await stepOf($, 't1', 2)

    expect(sent.map(s => s.effort)).toEqual(['high', 'high', 'high'])
  })
})

describe('updates', () => {
  const DESK = { options: { layout: 'default' } } as never
  /** A session with `installed` on disk and `latest` on main; records what the mod runs. */
  function world(on: On, v: { installed: string; latest: string; fails?: string; git?: string; installPath?: string; noCli?: (bin: string) => boolean; env?: Record<string, string> }) {
    engine(on, v.env)
    const clock = mock.clock(on)
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('fs.read', (_$, e) => {
      if (String(e.path).replaceAll('\\', '/').endsWith('.claude-plugin/plugin.json')) return { value: JSON.stringify({ version: v.installed }) } as never
      if (v.installPath && String(e.path).replaceAll('\\', '/').endsWith('installed_plugins.json')) return { value: JSON.stringify({ plugins: { 'ipm-esforco@ipm-esforco-local': [{ installPath: v.installPath }] } }) } as never
      if (String(e.path).replaceAll('\\', '/').endsWith('marketplaces/ipm-esforco-local/public.json')) return { value: JSON.stringify([{ version: v.latest, note: 'Quick and Full as one switch.' }]) } as never
      return { value: '' } as never
    })
    on('http.fetch', (_$, e) => {
      if (String(e.url).includes('public.json'))
        return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify([{ version: v.latest, date: '2026-10-07', note: 'Quick and Full as one switch.' }]) } } as never
      return { value: { status: 404, ok: false, headers: {}, text: '' } } as never
    })
    const ran: string[] = []
    const envs: (Record<string, string> | undefined)[] = []
    on('process.run', (_$, e) => {
      // No claude where the app looks: the engine refuses to start it, as it does for a desktop-only user.
      if (v.noCli?.(e.argv[0])) return { deny: `$.process.run(${e.argv[0]}) failed to start: ENOENT: Command '${e.argv[0]}' not found or is in an unsafe location (current directory)` } as never
      ran.push(e.argv.join(' '))
      envs.push(e.init?.env)
      // git show answers with public.json as it is on stable, when the test gives one.
      const stdout = e.argv[0] === 'git' && e.argv.includes('show') ? (v.git ?? '') : ''
      return { value: v.fails ? { exitCode: 1, stdout: '', stderr: v.fails } : { exitCode: 0, stdout, stderr: '' } } as never
    })
    const commands: string[] = []
    const commandArgs: string[] = []
    on('command.run', (_$, e) => {
      commands.push(`/${e.command}`)
      if (e.args) commandArgs.push(`/${e.command} ${e.args}`)
      return { text: 'ok' }
    })
    const copied: string[] = []
    on('ui.copy', (_$, e) => {
      copied.push((e as { text: string }).text)
      return { value: { isCopied: true as const } } as never
    })
    return { clock, ran, envs, commands, commandArgs, copied }
  }
  /** Through the setup guide a first session opens, which takes the band before any card. */
  async function pastSetup(ui: { find: (q: { key: string }) => Promise<unknown>; press: (q: { key: string }) => Promise<unknown> }) {
    for (let i = 0; i < 6 && (await ui.find({ key: 'setup-close' })); i++)
      await ui.press({ key: (await ui.find({ key: 'setup-perfil-auto' })) ? 'setup-next' : 'setup-close' })
  }
  const start = ($: Engine) => $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)

  // fork IPM: atualização pelo upstream desligada
  test.skip('versions compare by number and releases.json gives its newest entry', () => {
    expect(isNewer('1.35.80', '1.35.79')).toBe(true)
    expect(isNewer('1.36.0', '1.35.99')).toBe(true)
    expect(isNewer('1.35.9', '1.35.10')).toBe(false)
    expect(isNewer('1.35.79', '1.35.79')).toBe(false)
    expect(latestRelease('[{"version":"1.2.3","note":"x"},{"version":"1.2.2"}]')).toEqual({ version: '1.2.3', note: 'x' })
    expect(latestRelease('not json')).toBeUndefined()
    expect(latestRelease('[{"version":"latest"}]')).toBeUndefined()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('Check for updates in Settings looks now, past a Later, and offers the install in the same place', DESK, async ($, on) => {
    world(on, { installed: '1.0.0', latest: '1.0.1' })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'update-later' })
    expect(await drawn(ui)).not.toContain('is out')
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const panel = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    expect(await panel.find({ key: 'settings-check-update' })).toBeDefined()
    await panel.press({ key: 'settings-check-update' })
    await settle()
    expect((await panel.find({ key: 'settings-update' }))?.text).toContain('Atualizar para 1.0.1')
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('a version found earlier is not offered once the installed one is as new', DESK, async ($, on) => {
    const v = { installed: '1.0.0', latest: '1.0.1' }
    world(on, v)
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'update-later' })
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const panel = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await panel.press({ key: 'settings-check-update' })
    await settle()
    expect((await panel.find({ key: 'settings-update' }))?.text).toContain('Atualizar para 1.0.1')
    // Installed some other way (a dev release, claude plugin update), and newer than what was found.
    v.installed = '1.0.2'
    v.latest = '1.0.2'
    await start($)
    await settle()
    const again = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    expect(await again.find({ key: 'settings-update' })).toBeUndefined()
    expect(await again.find({ key: 'settings-check-update' })).toBeDefined()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('Check for updates trusts git over a web answer that lags behind', DESK, async ($, on) => {
    const w = world(on, { installed: '1.0.1', latest: '1.0.1', git: JSON.stringify([{ version: '1.0.2', note: 'From git.' }]) })
    await start($)
    await settle()
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const panel = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(panel)
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const again = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await again.press({ key: 'settings-check-update' })
    await settle()
    expect((await again.find({ key: 'settings-update' }))?.text).toContain('Atualizar para 1.0.2')
    expect(w.ran.some(r => r.includes('fetch -q --depth 1 --filter=blob:none origin stable'))).toBe(true)
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('Check for updates looks again while an earlier Updated card is still up', DESK, async ($, on) => {
    const v = { installed: '1.0.0', latest: '1.0.1' }
    world(on, v)
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'update-go' })
    await settle()
    v.installed = '1.0.1'
    await start($)
    await settle()
    expect(await drawn(ui)).toContain('Atualizado para 1.0.1')
    // A newer release lands while that card is still showing.
    v.latest = '1.0.2'
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const panel = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await panel.press({ key: 'settings-check-update' })
    await settle()
    expect((await panel.find({ key: 'settings-update' }))?.text).toContain('Atualizar para 1.0.2')
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('Check for updates says Atualizado when there is nothing newer', DESK, async ($, on) => {
    world(on, { installed: '1.0.1', latest: '1.0.1' })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const panel = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await panel.press({ key: 'settings-check-update' })
    await settle()
    expect(await drawn(panel)).toContain('Atualizado')
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('the one button says Compact, opens the compact step, and stays on a narrow bar', DESK, async ($, on) => {
    world(on, { installed: '1.0.1', latest: '1.0.1' })
    await start($)
    await settle()
    const wide = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(wide)
    expect(await wide.find({ key: 'dash-compact' })).toBeUndefined()
    expect(await wide.find({ key: 'dash-handoff' })).toBeDefined()
    await wide.press({ key: 'dash-handoff' })
    await settle()
    expect(await drawn(wide)).toContain('compact-bar')
    await wide.press({ key: 'compact-close' })
    await settle()
    await wide.unmount()
    const narrow = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', component: 'AbovePrompt', props: { ...BAND.props, bodyColumns: 60 } } as never)
    await pastSetup(narrow)
    expect(await narrow.find({ key: 'dash-handoff' })).toBeDefined()
    await narrow.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('a newer version is offered; ✕ puts it away for a day, then it is offered again', DESK, async ($, on) => {
    world(on, { installed: '1.0.0', latest: '1.0.1' })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    expect(await drawn(ui)).toContain('IPM Effort 1.0.1 is out')
    expect((await ui.find({ key: 'update-go' }))?.text).toContain('Atualizar')

    await ui.press({ key: 'update-later' })
    expect(await drawn(ui)).not.toContain('is out')
    await start($)
    await settle()
    expect(await drawn(ui)).not.toContain('is out')

    // A day later, or a newer version, comes back.
    expect(updateSnoozed({ version: '1.0.1', at: 0 }, '1.0.1', 23 * 3600_000)).toBe(true)
    expect(updateSnoozed({ version: '1.0.1', at: 0 }, '1.0.1', 25 * 3600_000)).toBe(false)
    expect(updateSnoozed({ version: '1.0.1', at: 0 }, '1.0.2', 60_000)).toBe(false)
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('nothing is offered when the installed version is the newest', DESK, async ($, on) => {
    world(on, { installed: '1.0.1', latest: '1.0.1' })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    expect(await drawn(ui)).not.toContain('update-card')
    await ui.unmount()
  })

  test('a busca e a prévia só informam o comando manual', DESK, async ($, on) => {
    const w = world(on, { installed: '1.0.0', latest: '1.0.1' })
    const toasts: string[] = []
    on('ui.toast', (_$, e) => {
      toasts.push(e.text)
      return { value: undefined } as never
    })
    const manual = 'claude plugin update ipm-esforco@ipm-esforco-local'
    await $.command.run({ ...comando, args: 'settings' })
    const panel = await $.ui.mount(DESK_BAND)
    await panel.press({ key: 'settings-check-update' })
    expect(await drawn(panel)).not.toContain('Atualizado')
    await panel.press({ key: 'settings-close' })
    await panel.unmount()
    await $.command.run({ ...comando, args: 'card offer' })
    const ui = await $.ui.mount(DESK_BAND)
    await ui.press({ key: 'update-go' })
    expect(await drawn(ui)).not.toContain('Atualizado')
    expect((await $.command.run({ ...comando, args: 'update' })).text).toContain(manual)
    await settle()
    expect(toasts.filter(t => t.includes(manual))).toHaveLength(3)
    expect(w.ran).toEqual([])
    expect(w.commands).not.toContain('/reload-plugins')
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('Update runs the two claude plugin commands, reloads, and the new version says Updated with a link', DESK, async ($, on) => {
    const v = { installed: '1.0.0', latest: '1.0.1' }
    const w = world(on, v)
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    w.ran.length = 0
    await ui.press({ key: 'update-go' })
    await settle()
    expect(w.ran).toEqual(['claude plugin marketplace update ipm-esforco-local', 'claude plugin update ipm-esforco@ipm-esforco-local'])
    expect(w.commands).toContain('/reload-plugins')
    // Forced: a plain reload holds the new version back to keep the cache, and the old code would go on running.
    expect(w.commandArgs).toContain('/reload-plugins --force')

    // The reload: the new version on disk starts again.
    v.installed = '1.0.1'
    await start($)
    await settle()
    const text = await drawn(ui)
    expect(text).toContain('Atualizado para 1.0.1')
    expect(text).toContain('/whats-new/')
    expect(text).toContain('Dar estrela no GitHub')
    await ui.press({ key: 'update-share-go' })
    await settle()
    expect(w.copied).toEqual(['https://github.com/viniciusfilhobr-commits/ipm-effort'])
    expect(text).toContain('github.com/viniciusfilhobr-commits/ipm-effort')
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('Settings shows no Star link anywhere; it belongs on the Updated card only', DESK, async ($, on) => {
    world(on, { installed: '1.0.1', latest: '1.0.1' })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'dash-settings' })
    expect(await drawn(ui)).not.toContain('Star')
    await ui.press({ key: 'settings-card-show' })
    expect(await drawn(ui)).not.toContain('Star')
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('Uninstall in Customize asks for a second press, then uninstalls and reloads', DESK, async ($, on) => {
    const w = world(on, { installed: '1.0.1', latest: '1.0.1' })
    on('ui.toast', () => ({ value: undefined }) as never)
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'dash-settings' })
    await ui.press({ key: 'settings-card-show' })
    expect(await drawn(ui)).toContain('Personalizar')
    w.ran.length = 0
    await ui.press({ key: 'settings-uninstall' })
    expect(w.ran).toEqual([])
    expect(await drawn(ui)).toContain('Clique de novo pra desinstalar')
    await ui.press({ key: 'settings-uninstall' })
    await settle()
    expect(w.ran).toEqual(['claude plugin uninstall ipm-esforco@ipm-esforco-local'])
    expect(w.commands).toContain('/reload-plugins')
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('a failed update says why and offers to try again', DESK, async ($, on) => {
    world(on, { installed: '1.0.0', latest: '1.0.1', fails: 'network down' })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'update-go' })
    await settle()
    const text = await drawn(ui)
    expect(text).toContain('Falha na atualização')
    expect(text).toContain('network down')
    expect((await ui.find({ key: 'update-go' }))?.text).toContain('Tentar de novo')
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('a failed clone names git\'s own reason, not the tail of a wrapped sentence', () => {
    const ssh = [
      '✘ Failed to install plugin "ipm-esforco@ipm-esforco-local": Failed to clone repository: Cloning into \'C:\\x\\temp_github_1\'...',
      'git@github.com: Permission denied (publickey).',
      'fatal: Could not read from remote repository.',
      '',
      'Please make sure you have the correct access rights',
      'and the repository exists.',
    ].join('\r\n')
    expect(updateFailure(ssh)).toBe('Could not read from remote repository.')
    expect(updateFailure('✘ Plugin "ipm-esforco" not found in marketplace\n')).toBe('Plugin "ipm-esforco" not found in marketplace')
    expect(updateFailure('network down')).toBe('network down')
    expect(updateFailure('x'.repeat(300))).toHaveLength(160)
    expect(updateFailure('')).toBe('')
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('claude is looked for on PATH, then where the Windows and Mac installers put it', () => {
    expect(claudeCandidates('C:/Users/friend')).toEqual(['claude', 'C:/Users/friend/.local/bin/claude.exe'])
    expect(claudeCandidates('/Users/friend')).toEqual(['claude', '/Users/friend/.local/bin/claude'])
    expect(claudeCandidates(undefined)).toEqual(['claude'])
    expect(noClaudeHint("$.process.run(claude) failed to start: ENOENT: Command 'claude' not found or is in an unsafe location (current directory)", 'C:/Users/friend')).toContain('install.ps1')
    expect(noClaudeHint('spawn claude ENOENT', '/Users/friend')).toContain('install.sh')
    expect(noClaudeHint('network down', '/Users/friend')).toBeUndefined()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('with no claude on PATH, the update runs the installed one in .local/bin', DESK, async ($, on) => {
    const w = world(on, { installed: '1.0.0', latest: '1.0.1', noCli: bin => bin === 'claude', env: { USERPROFILE: 'C:/Users/friend' } })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'update-go' })
    await settle()
    expect(w.ran.filter(r => r.includes('plugin update ipm-esforco@'))).toEqual(['C:/Users/friend/.local/bin/claude.exe plugin update ipm-esforco@ipm-esforco-local'])
    expect(await drawn(ui)).toContain('Atualizado para 1.0.1')
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('with no claude anywhere, a failed update says the CLI is needed and how to get it', DESK, async ($, on) => {
    const { copied } = world(on, { installed: '1.0.0', latest: '1.0.1', noCli: () => true, env: { USERPROFILE: 'C:/Users/friend' } })
    on('ui.toast', () => ({ value: undefined }) as never)
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'update-go' })
    await settle()
    const text = await drawn(ui)
    expect(text).toContain('Falha na atualização')
    expect(text).toContain('install.ps1')
    expect(text).not.toContain('ENOENT')
    // The line can be cut off on a narrow card: Copy install command hands it over whole.
    await ui.press({ key: 'update-copy' })
    expect(copied).toEqual(['irm https://claude.ai/install.ps1 | iex'])
    await ui.unmount()
  })

  // fork IPM: atualização pelo upstream desligada
  test.skip('the update reaches GitHub over HTTPS, so users without an SSH key there can update', DESK, async ($, on) => {
    const w = world(on, { installed: '1.0.0', latest: '1.0.1' })
    await start($)
    await settle()
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND })
    await pastSetup(ui)
    await ui.press({ key: 'update-go' })
    await settle()
    const steps = w.ran.map((r, i) => [r, w.envs[i]] as const).filter(([r]) => r.startsWith('claude plugin'))
    expect(steps.slice(-2).map(([r]) => r)).toEqual(['claude plugin marketplace update ipm-esforco-local', 'claude plugin update ipm-esforco@ipm-esforco-local'])
    for (const [, env] of steps) expect(env).toMatchObject({ GIT_CONFIG_KEY_0: 'url.https://github.com/viniciusfilhobr-commits/ipm-effort.insteadOf', GIT_CONFIG_VALUE_0: 'git@github.com:viniciusfilhobr-commits/ipm-effort' })
    await ui.unmount()
  })

})

describe('agent panel', () => {
  const PANE = {
    plugin: 'ipm-esforco',
    surface: 'desktop',
    component: 'Pane',
    requestId: 'ipm-esforco-agents',
    props: { title: 'Agents', isFocused: false, bodyColumns: 46, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  } as never
  const start = async ($: Engine, on: On) => {
    engine(on)
    mock.clock(on)
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    on('classic.SessionStart', () => ({}) as never)
    on('ui.open', () => ({ value: { isPlaced: true } }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
  }

  test('cabeçalho com zero, um e dois agentes', async ($, on) => {
    let n = 0
    on('agent.spawn', () => ({ agentId: `a${++n}`, model: 'claude-haiku-5-5' }) as never)
    await start($, on)
    await $.command.run({ command: 'esforco', args: 'agents' })
    const pane = await $.ui.mount(PANE)
    expect((await pane.find({ key: 'agents-head' }))?.text).toContain('Este chat')
    expect(await drawn(pane)).toContain('Os agentes aparecem aqui')
    expect(await drawn(pane)).not.toContain('agents quiet')
    for (const nome of ['1 agente', '2 agentes']) {
      await $.agent.spawn({ prompt: 'pesquisar', description: 'consulta', subagentType: 'Explore' } as never)
      expect((await pane.find({ key: 'agents-head' }))?.text).toContain(nome)
    }
    await pane.unmount()
  })

  test('the demo shows a card per agent still going and folds the finished ones into one', async ($, on) => {
    await start($, on)
    const reply = await $.command.run({ command: 'esforco', args: 'agents demo' })
    expect(String(reply.text)).toContain('painel de agentes')
    const pane = await $.ui.mount(PANE)
    const text = await drawn(pane)
    // A tree for tools/render-band (--tree), when asked for.
    if (text && (globalThis as { AGENT_TREE?: boolean }).AGENT_TREE) console.log(`AGENT_TREE ${text}`)
    for (const id of ['demo-1', 'demo-2', 'demo-3']) expect(await pane.find({ key: `agent-${id}` })).toBeDefined()
    expect(await pane.find({ key: 'agent-demo-4' })).toBeUndefined()
    expect(text).toContain('✓ 2 concluídos')
    expect(text).toContain('1 aguardando')
    expect(text).toContain('aguardando Bash npm test')
    // Pressing a card opens it: the pick and why show.
    await pane.press({ key: 'agent-demo-2-press' })
    expect(await drawn(pane)).toContain('revisão antes de integrar')
    await pane.unmount()
  })

  test('a spawned agent runs, waits on a long tool, and is done when its loop answers', async ($, on) => {
    on('agent.spawn', () => ({ agentId: 'a1', model: 'claude-haiku-5-5' }) as never)
    on('tool.call', () => ({ result: 'ok', isError: false }) as never)
    on('turn.complete', () => ({ text: '' }))
    await start($, on)
    await $.agent.spawn({ prompt: 'look around', description: 'find the hooks', subagentType: 'Explore' } as never)
    await $.command.run({ command: 'esforco', args: 'agents' })
    const pane = await $.ui.mount(PANE)
    expect(await drawn(pane)).toContain('1 em execução')
    expect(await drawn(pane)).toContain('find the hooks')
    await $.tool.call({ tool: 'Grep', pattern: 'agentId', agentId: 'a1' } as never)
    expect(await drawn(pane)).toContain('Grep agentId')
    await $.turn.complete({ turnId: 'x', agentId: 'a1', answer: 'found', durationMs: 1, isAborted: false, reason: 'answer' } as never)
    const text = await drawn(pane)
    expect(text).toContain('Tudo concluído')
    expect(text).toContain('✓ 1 concluído')
    await pane.unmount()
  })

  test('with Helpers on, the judge picks a subagent\'s effort at its spawn and every request of it runs at that', { options: { helpers: 'on' } } as never, async ($, on) => {
    const asked = judgeSays(on, '{"model":"opus","effort":"low","why":"quick search"}')
    on('agent.spawn', () => ({ agentId: 'h1', model: 'claude-opus-5-6' }) as never)
    on('turn.complete', () => ({ text: '' }))
    const sent = recordSteps(on)
    await start($, on)
    await $.agent.spawn({ prompt: 'list the files under hooks', description: 'find files', subagentType: 'Explore' } as never)
    expect(asked.some(p => p.includes('Explore subagent'))).toBe(true)
    for (const index of [0, 1]) {
      for await (const _ of $.turn.step({ turnId: 't1', index, model: 'claude-opus-5-6', effort: 'high', messageCount: 1, agentId: 'h1' } as never)) {
        // drain
      }
    }
    // Helpers start at medium: a low verdict comes up to it.
    expect(sent.map(s => s.effort)).toEqual(['medium', 'medium'])
    await $.command.run({ command: 'esforco', args: 'agents' })
    const pane = await $.ui.mount(PANE)
    await pane.press({ key: 'agent-h1-press' }).catch(() => undefined)
    expect(await drawn(pane)).toContain('Medium')
    expect(await drawn(pane)).toContain('ajudantes começam no médio')
    await pane.unmount()
  })

  test('a subagent\'s first request before its spawn resolves still gets the picked effort', { options: { helpers: 'on' } } as never, async ($, on) => {
    judgeSays(on, '{"model":"opus","effort":"low","why":"quick search"}')
    const sent = recordSteps(on)
    on('agent.list', () => ({ value: [{ id: 'h2', description: 'find files', type: 'Explore', status: 'running' }] }) as never)
    // The engine's own spawn: the subagent's first request goes out before the spawn answers with its id.
    let early: Promise<void> | null = null
    on('agent.spawn', async () => {
      early = (async () => {
        for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'claude-opus-5-6', effort: 'high', messageCount: 1, agentId: 'h2' } as never)) {
          // drain
        }
      })()
      await early
      return { agentId: 'h2', model: 'claude-opus-5-6' } as never
    })
    await start($, on)
    await $.agent.spawn({ prompt: 'list the files under hooks', description: 'find files', subagentType: 'Explore' } as never)
    expect(sent.map(s => s.effort)).toEqual(['medium'])
  })

  test('a refused Fable spawn leaves no effort pick for the next helper of the same parent', { options: { helpers: 'on' } } as never, async ($, on) => {
    judgeSays(on, '{"model":"opus","effort":"low","why":"quick search"}')
    const sent = recordSteps(on)
    on('tool.call', (_$, e) => {
      if (e.tool !== 'AskUserQuestion') return { result: 'ok', isError: false } as never
      const questions = (e as unknown as { questions: { question: string }[] }).questions
      return { result: { questions, answers: { [questions[0].question]: 'Não usar' } }, isError: false } as never
    })
    on('agent.list', () => ({ value: [{ id: 'h3', description: 'find files', type: 'Explore', status: 'running' }] }) as never)
    on('agent.spawn', () => ({ agentId: 'h3', model: 'claude-opus-5-6' }) as never)
    await start($, on)
    const r = await $.agent.spawn({ prompt: 'list the files under hooks', description: 'find files', subagentType: 'Explore', model: 'fable' } as never)
    expect(r).toMatchObject({ deny: expect.stringContaining('não autorizou') })
    // A loop of the same parent, type and description: without a pending pick it runs at the chat's effort.
    for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'claude-opus-5-6', effort: 'high', messageCount: 1, agentId: 'h3' } as never)) {
      // drain
    }
    expect(sent.map(s => s.effort)).toEqual(['high'])
  })

  test("helperFloor: medium, the person's Min when higher, never above their Max", () => {
    expect(helperFloor('low', 'max')).toBe('medium')
    expect(helperFloor('high', 'max')).toBe('high')
    expect(helperFloor('low', 'low')).toBe('low')
  })

  test('with Helpers off, a subagent runs at the chat\'s effort and the judge is not asked', async ($, on) => {
    const asked = judgeSays(on, '{"model":"opus","effort":"low","why":"quick search"}')
    on('agent.spawn', () => ({ agentId: 'h3', model: 'claude-opus-5-6' }) as never)
    const sent = recordSteps(on)
    await start($, on)
    await $.agent.spawn({ prompt: 'list the files', description: 'tarefa qualquer', subagentType: 'tipo-sem-regra' } as never)
    for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'claude-opus-5-6', effort: 'high', messageCount: 1, agentId: 'h3' } as never)) {
      // drain
    }
    expect(asked.some(p => p.includes('subagent'))).toBe(false)
    expect(sent.map(s => s.effort)).toEqual(['high'])
  })

  test('with Helpers off, a subagent of a judged turn runs at the turn\'s effort, never below medium', async ($, on) => {
    engine(on)
    let verdict = '{"model":"opus","effort":"xhigh","why":"hard"}'
    const asked: string[] = []
    on('model.complete', (_$, e) => {
      asked.push(e.prompt)
      return { value: { isAnswered: true as const, text: verdict, usage: USAGE } }
    })
    on('agent.spawn', () => ({ agentId: 'h4', model: 'claude-opus-5-6' }) as never)
    const sent = recordSteps(on)
    const sub = async () => {
      for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'claude-opus-5-6', effort: 'medium', messageCount: 1, agentId: 'h4' } as never)) {
        // drain
      }
    }
    await $.prompt.submit({ text: 'find why the relay drops messages', wait: false, origin: { kind: 'composer' } })
    await $.agent.spawn({ prompt: 'read relay/worker.js', description: 'tarefa qualquer', subagentType: 'tipo-sem-regra' } as never)
    await sub()
    verdict = '{"model":"opus","effort":"low","why":"small"}'
    await $.prompt.submit({ text: 'list the files in hooks', wait: false, origin: { kind: 'composer' } })
    await sub()
    // No judge call for the subagent itself; it follows the turn, raised to medium at least.
    expect(asked.some(p => p.includes('subagent'))).toBe(false)
    expect(sent.map(s => s.effort)).toEqual(['xhigh', 'medium'])
  })

  test('the demo map shows the parts touched; a part opens to its files', async ($, on) => {
    await start($, on)
    await $.command.run({ command: 'esforco', args: 'agents demo' })
    const pane = await $.ui.mount(PANE)
    const text = await drawn(pane)
    expect(text).toContain('Mapa')
    expect(text).toContain('Partes acessadas: 5')
    expect(text).toContain('Mapa com 5 partes do código')
    // The main chat's own list is the total progress: 2 de 5 etapas.
    expect(text).toContain('2 de 5 etapas')
    expect(text).not.toContain('register.tsx')
    await pane.press({ key: 'mod-hooks-press' })
    const open = await drawn(pane)
    expect(open).toContain('register.tsx')
    expect(open).toContain('agents.tsx')
    await pane.unmount()
  })

  test("a file the main chat reads lands on the map under its folder", async ($, on) => {
    on('tool.call', () => ({ result: 'ok', isError: false }) as never)
    on('fs.read', () => ({ value: "import { a } from '../types'" }) as never)
    on('session.root', () => ({ value: '/proj' }) as never)
    on('fs.stat', (_$, e) => ({ value: { kind: e.path === '/proj' ? 'dir' : 'file', realPath: e.path } }) as never)
    await start($, on)
    await $.tool.call({ tool: 'Read', file_path: '/proj/hooks/x.ts' } as never)
    await $.command.run({ command: 'esforco', args: 'agents' })
    const pane = await $.ui.mount(PANE)
    const text = await drawn(pane)
    expect(text).toContain('Partes acessadas: 1')
    expect(text).toContain('hooks')
    await pane.unmount()
  })

  test('o mapa só relê arquivos resolvidos dentro da raiz real da sessão', async ($, on) => {
    on('tool.call', () => ({ result: 'ok', isError: false }) as never)
    on('session.root', () => ({ value: '/proj' }) as never)
    const reads: string[] = []
    on('fs.read', (_$, e) => {
      reads.push(String(e.path))
      return { value: '' } as never
    })
    on('fs.stat', (_$, e) => {
      const realPath = !e.resolve ? undefined : e.path === '/proj' ? '/real'
        : e.path === '/proj/hooks/x.ts' ? '/real/hooks/x.ts'
        : e.path === '/proj/link.ts' ? '/real-fora/y.ts' : undefined
      return { value: { kind: e.path === '/proj' ? 'dir' : 'file', realPath } } as never
    })
    await start($, on)
    reads.length = 0
    for (const file_path of ['../x.ts', '..\\x.ts', '/proj/../x.ts', '/proj2/x.ts', '/Proj/x.ts', 'link.ts', 'sem-destino.ts', './src/../hooks/x.ts']) {
      await $.tool.call({ tool: 'Read', file_path } as never)
    }
    expect(reads.filter(p => p.endsWith('.ts'))).toEqual(['/real/hooks/x.ts'])
    expect(importsOf('a.ts', "import x from '../fora'")).toEqual([])
    expect(importsOf('a.py', 'from ..fora import x')).toEqual([])
    expect(relPath('C:fora.ts', 'C:/proj')).toBeNull()
    expect(relPath('C:\\proj\\..\\fora.ts', 'C:/proj')).toBeNull()
    expect(relPath('D:/proj/x.ts', 'C:/proj')).toBeNull()
    expect(relPath('a.ts', '')).toBeNull()
  })

  test('imports, folders and links between parts', () => {
    expect(relPath('C:\\proj\\hooks\\a.ts', 'C:/proj')).toBe('hooks/a.ts')
    expect(relPath('/elsewhere/a.ts', '/proj')).toBeNull()
    // POSIX: barra invertida é nome, não separador; nunca vira outro arquivo.
    expect(relPathIn('/proj/dir\\x.ts', '/proj')).toBeNull()
    expect(relPathIn('dir\\x.ts', '/proj')).toBeNull()
    expect(relPathIn('/proj/dir/x.ts', '/proj')).toBe('dir/x.ts')
    // Windows: na raiz e nos caminhos de arquivo a barra invertida segue separador.
    expect(relPathIn('C:\\proj\\src\\main.js', 'C:\\proj')).toBe('src/main.js')
    // Import com barra invertida é ignorado nas duas plataformas: nunca liga ao arquivo errado.
    expect(importsOf('src/main.js', "const u = require('./lib\\\\util.js')")).toEqual([])
    expect(importsOf('src/main.js', "const u = require('./lib/util.js')")).toEqual(['src/lib/util'])
    expect(importsOf('hooks/a.tsx', "import x from './b'\nimport type { T } from '../types'")).toEqual(['hooks/b', 'types'])
    expect(importsOf('pkg/mod.py', 'from .util import x\nimport os')).toEqual(['pkg/util', 'os'])
    expect(moduleOf('docs/agent-panel/mockups/x.mjs')).toBe('docs/agent-panel')
    expect(moduleOf('README.md')).toBe('project')
    let files = withTouch([], 'hooks/a.ts', false, 'main', 1, ['types'])
    files = withTouch(files, 'types/index.d.ts', true, 'a1', 2, [])
    expect(moduleLinks(files)).toEqual(['hooks>types'])
    expect(files.find(f => f.path === 'types/index.d.ts')?.by).toEqual(['a1'])
  })
})

describe('theme', () => {
  test('readConfig reads orange and falls back to violet', () => {
    expect(readConfig({ theme: 'orange' }).theme).toBe('orange')
    expect(readConfig({ theme: ' orange ' }).theme).toBe('orange')
    expect(readConfig({ theme: 'pink' }).theme).toBe('violet')
    expect(readConfig({}).theme).toBe('violet')
  })

  test('orange turns the violets and leaves greys, greens, blues and yellows alone', () => {
    try {
      setTheme('orange')
      const hue = (hex: string) => {
        const n = parseInt(hex.slice(1), 16)
        const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
        const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
        const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
        return (h * 60 + 360) % 360
      }
      for (const violet of ['#a79cf7', '#b9a7ff', '#7c6cf0', '#4a3f80', '#15121f', '#9b7bff', '#e4dfff'])
        expect(Math.abs(hue(tintHex(violet)) - 15) < 4).toBe(true)
      for (const same of ['#ffffff', '#000000', '#141416', '#d4d4d8', '#8b8b93', '#2c2c31', '#7fe0a4', '#e0a33a', '#7cc4ff', '#e5534b', '#5d6a86'])
        expect(tintHex(same)).toBe(same)
      expect(tint('<stop stop-color="#a79cf7"/><path fill="#ffffff"/>')).toBe(`<stop stop-color="${tintHex('#a79cf7')}"/><path fill="#ffffff"/>`)
    } finally {
      setTheme('violet')
    }
  })

  test('rose turns the violets pink, leaves the signal colours alone, and draws the sparkles as falling petals', () => {
    expect(readConfig({ theme: 'rose' }).theme).toBe('rose')
    try {
      setTheme('rose')
      const hue = (hex: string) => {
        const n = parseInt(hex.slice(1), 16)
        const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
        const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
        const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
        return (h * 60 + 360) % 360
      }
      for (const violet of ['#a79cf7', '#b9a7ff', '#7c6cf0', '#4a3f80', '#9b7bff'])
        expect(Math.abs(hue(tintHex(violet)) - 340) < 4).toBe(true)
      for (const same of ['#ffffff', '#141416', '#7fe0a4', '#e0a33a', '#7cc4ff', '#e5534b'])
        expect(tintHex(same)).toBe(same)
      const art = '<svg><style>.sp{fill:#fff}</style><rect fill="#7c6cf0" width="9" height="9"/><path class="sp" style="transform-origin:168px 8px;animation-duration:4.2s;animation-delay:0.3s" d="M168 6.4 L168.34 7.66 Z"/></svg>'
      const petals = tint(art)
      expect(petals).toContain('class="pt"')
      expect(petals).toContain('<g transform="translate(168 0)">')
      expect(petals).toContain('@keyframes fall')
      expect(petals).not.toContain('class="sp"')
      // Art with no violet in it (the green Done card) keeps its sparkles.
      const green = '<svg><style>.sp{fill:#fff}</style><rect fill="#2fae62" width="9" height="9"/><path class="sp" style="transform-origin:168px 8px;animation-duration:4.2s;animation-delay:0.3s" d="M168 6.4 L168.34 7.66 Z"/></svg>'
      expect(tint(green)).toContain('class="sp"')
      expect(tint(green)).not.toContain('class="pt"')
      // Orange keeps the sparkles.
      setTheme('orange')
      expect(tint(art)).toContain('class="sp"')
    } finally {
      setTheme('violet')
    }
  })

  test('violet changes nothing and the Svg is left as it is', () => {
    setTheme('violet')
    const Svg = (p: Record<string, unknown>) => p
    expect(tint('#a79cf7')).toBe('#a79cf7')
    expect(themedSvg(Svg)).toBe(Svg)
    try {
      setTheme('orange')
      const wrapped = themedSvg(Svg) as typeof Svg
      expect(wrapped({ source: '<g fill="#a79cf7"/>' }).source).toBe(`<g fill="${tintHex('#a79cf7')}"/>`)
      expect(wrapped({ source: 42 }).source).toBe(42)
    } finally {
      setTheme('violet')
    }
  })
})

describe('compatibilidade dos perfis', () => {
  test('antes do primeiro pedido, o guia e a barra usam o Vídeo recuperado do store', async ($, on) => {
    engine(on, { HOME: '/casa' }, undefined, [], { savedSettings: { perfil: 'video', layout: 'minimal' } })
    mock.clock(on)
    on('fs.read', (_$, e) => ({ value: String(e.path).endsWith('perfil-video.json') ? '{"pastas":["/privada"]}' : '' }))
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    await $.session.start({ cwd: '/comum', isInteractive: true, surface: 'desktop' } as never)
    const footer = await $.ui.mount(FOOTER)
    expect(await drawn(footer)).toContain('"label":"Vídeo"')
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toMatch(/"key":"setup-perfil-video"[^}]*"variant":"primary"/)
    await band.press({ key: 'setup-close' })
    await footer.press({ key: 'footer-perfil' })
    expect(await band.find({ key: 'settings-perfil-video' })).toBeDefined()
    await band.unmount()
    await footer.unmount()
  })

  test('se o arquivo foi removido, descrição, seleção e Próximo indicam Auto', async ($, on) => {
    engine(on, {}, undefined, [], { savedSettings: { perfil: 'video' } })
    mock.clock(on)
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('fs.read', () => ({ value: '' }))
    const escritos: unknown[] = []
    on('config.set', (_$, e) => { escritos.push([e.key, e.value]); return { value: e.value } as never })
    await $.session.start({ cwd: '/comum', isInteractive: true } as never)
    const band = await $.ui.mount(DESK_BAND)
    expect(await drawn(band)).toMatch(/"key":"setup-perfil-auto"[^}]*"variant":"primary"/)
    expect(await band.find({ key: 'setup-perfil-video' })).toBeUndefined()
    await band.press({ key: 'setup-next' })
    await band.press({ key: 'setup-close' })
    expect(escritos).toContainEqual(['ipm-esforco.perfil', 'auto'])
    await $.command.run({ ...comando, args: 'settings' })
    expect(await drawn(band)).toContain('Adivinha pelo pedido e pela pasta')
    await band.unmount()
  })

  test('settings legados usam Haiku, ignoram a chave e só gravam campos atuais', async ($, on) => {
    const legado = { judge: 'jev', typesafeKey: 'exemplo-inerte' }
    const atual = readConfig(legado)
    expect(atual.judge).toBe('haiku')
    expect('typesafeKey' in atual).toBe(false)
    const contagem = { haiku: 2, ms: 100, tokens: 50 }
    expect(asSpent({ judge: { ...contagem, jev: 3 } }).judge).toEqual(contagem)
    expect(passoDoGuia(legado.judge)).toBe('perfil')
    expect(cartaoDoPainel('judge')).toBeNull()
    engine(on, {}, undefined, [], {
      savedSettings: legado,
      setupSave: { judge: legado.judge, key: legado.typesafeKey, perfil: 'roteiro' },
    })
    mock.clock(on)
    const pedidos = judgeSays(on, '{"model":"sonnet","effort":"low","why":"simples"}')
    const destinos: string[] = []
    on('fs.write', (_$, e) => { destinos.push(String(e.path)); return { value: undefined } as never })
    on('http.fetch', (_$, e) => { destinos.push(e.url); return { value: { ok: false, status: 404, text: '' } } as never })
    const escritos: string[] = []
    on('config.set', (_$, e) => { escritos.push(e.key); return { value: e.value } as never })
    await $.command.run({ ...comando, args: 'settings' })
    const band = await $.ui.mount(DESK_BAND)
    expect(await band.find({ key: 'settings-judge-test' })).toBeUndefined()
    expect(await drawn(band)).not.toContain('Jev')
    await band.press({ key: 'settings-perfil-geral' })
    await band.press({ key: 'settings-save' })
    await $.prompt.submit({ text: 'explique DNS', wait: false, origin: { kind: 'composer' } })
    expect(pedidos).toHaveLength(1)
    expect(escritos).toEqual(['ipm-esforco.perfil', 'ipm-esforco.perfil'])
    expect(destinos.filter(d => /typesafe|\.env/.test(d))).toEqual([])
    const stats = await $.command.run({ ...comando, args: 'stats' })
    expect(stats.text).toContain('Juiz: Haiku 1')
    expect(stats.text).not.toContain('Jev')
    await band.unmount()
  })

  const fixedLog = '/temporaria/ipm-esforco-proof.log'
  function recordWrites(on: On) {
    const files: { path: string; text: string }[] = []
    on('fs.write', (_$, e) => {
      files.push({ path: String(e.path), text: String(e.text) })
      return { value: undefined } as never
    })
    return files
  }
  async function submitLog($: Engine, text: string) {
    await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
    // A prova é assíncrona e não atrasa o pedido.
    await settle()
  }
  const logCases = [
    { text: 'effort high pedido-sigiloso', code: 'named high' },
    { text: 'explique DNS dado-reservado', code: 'judged sonnet low' },
    { text: 'explique TCP sem-resposta', code: 'no_verdict' },
    { text: '[fase: Área Oculta · Loja Secreta · Sonnet · Medium]\nmonte a página interna', code: 'rule sonnet medium' },
    { text: 'crie um site para Loja Secreta', code: 'judged sonnet low', project: true },
  ]
  test('o log em POSIX respeita a barra invertida do TMPDIR como parte do nome', async ($, on) => {
    engine(on, { IPM_EFFORT_LOG: '1', TMPDIR: '/base/temporaria\\/' })
    mock.clock(on)
    judgeSays(on, '{"model":"sonnet","effort":"low","why":"x"}')
    const files = recordWrites(on)
    await submitLog($, 'explique DNS')
    const paths = [...new Set(files.map(f => f.path).filter(p => p.endsWith('ipm-esforco-proof.log')))]
    expect(paths).toEqual(['/base/temporaria\\/ipm-esforco-proof.log'])
  })

  for (const item of logCases) {
    test(`o log guarda só o tamanho do pedido e campos fixos em ${item.code} (${item.text.length})`, async ($, on) => {
      engine(on, { IPM_EFFORT_LOG: '1', TMPDIR: '/temporaria/' })
      mock.clock(on)
      const answer = JSON.stringify({ model: 'sonnet', effort: 'low', why: item.text, projeto: !!item.project })
      const asked = judgeSays(on, item.code === 'no_verdict' ? 'resposta-inválida' : answer)
      const files = recordWrites(on)
      await submitLog($, item.text)
      const logs = files.filter(f => f.path === fixedLog)
      expect(logs.length).toBeGreaterThan(0)
      const all = logs.map(f => f.text).join('\n')
      expect(all).toContain(` ${item.code} ${item.text.length} caracteres`)
      if (item.project) expect(all).toContain(` project ${item.text.length} caracteres`)
      expect(asked.length).toBe(/^(named|rule)/.test(item.code) ? 0 : 1)
      expect(all).not.toContain(item.text)
      expect(all).not.toMatch(/Área Oculta|Loja Secreta|fase:|página interna|sigiloso|reservado|explique|sem-resposta|resposta-inválida/)
      for (const line of all.trim().split('\n').filter(Boolean)) {
        expect(line).toMatch(/^[\dT:.Z-]+ (named high|judged sonnet low|rule sonnet medium|no_verdict|project) \d+ caracteres( \d+ ms)?$/)
      }
    })
  }

  test('a continuação registra o tamanho integral, incluindo os espaços', async ($, on) => {
    engine(on, { IPM_EFFORT_LOG: '1', TEMP: '/temporaria' })
    mock.clock(on)
    const first = 'effort high primeiro-reservado'
    const next = '  continue!  '
    const files = recordWrites(on)
    await submitLog($, first)
    await submitLog($, next)
    const all = files.filter(f => f.path === fixedLog).map(f => f.text).join('\n')
    expect(all).toContain(` named high ${first.length} caracteres`)
    expect(all).toContain(` follow_up high ${next.length} caracteres`)
    expect(all).not.toMatch(/primeiro-reservado|continue|effort high/)
  })

  test('IPM_EFFORT_LOG só liga o arquivo fixo, inclusive no desenho da interface', async ($, on) => {
    engine(on, { IPM_EFFORT_LOG: '/qualquer/caminho', TEMP: '/temporaria', HOME: '/casa' })
    mock.clock(on)
    const files = recordWrites(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', ...BAND, props: { ...BAND.props, view: { secret: 'dado-da-tela' } } } as never)
    const text = 'effort high pedido-reservado'
    await submitLog($, text)
    await ui.unmount()
    expect(files.length).toBeGreaterThan(0)
    expect(files.every(f => f.path === fixedLog)).toBe(true)
    const all = files.map(f => f.text).join('\n')
    expect(all).toContain(` named high ${text.length} caracteres`)
    expect(all).toContain(' first_draw ')
    expect(all).not.toMatch(/pedido-reservado|dado-da-tela|bodyColumns/)
  })

  test('o log não copia descrição, identificador ou justificativa do ajudante', { options: { helpers: 'on' } } as never, async ($, on) => {
    engine(on, { IPM_EFFORT_LOG: '1', TEMP: '/temporaria' })
    mock.clock(on)
    const files = recordWrites(on)
    judgeSays(on, '{"model":"opus","effort":"low","why":"motivo-reservado"}')
    on('agent.spawn', () => ({ agentId: 'id-reservado', model: 'claude-opus-5-6' }) as never)
    recordSteps(on)
    await $.agent.spawn({ prompt: 'pesquisa-reservada', description: 'tarefa-reservada', subagentType: 'Explore' } as never)
    for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'claude-opus-5-6', effort: 'high', messageCount: 1, agentId: 'id-reservado' } as never)) {
      // Consome o turno do ajudante.
    }
    await settle()
    const all = files.filter(f => f.path === fixedLog).map(f => f.text).join('\n')
    expect(all).toContain(' spawn_helper medium')
    expect(all).toContain(' helper opus medium')
    expect(all).not.toMatch(/reservad|Explore/)
  })

  test('as variáveis antigas ativam os modelos e a prova no destino fixo', async ($, on) => {
    mock.env(on, { EFFORTLESS_LOG: '/nao-usar', EFFORTLESS_MODEL_UI: '1', TEMP: '/temporaria' })
    mock.store(on, {})
    mock.clock(on)
    on('prompt.submit', (_$, e) => ({ text: e.text }))
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('session.messages', () => ({ value: [] }) as never)
    const files = recordWrites(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    expect(await ui.find({ key: 'm-opus' })).toBeDefined()
    await submitLog($, 'effort high')
    expect(files.some(f => f.path === fixedLog && f.text.includes(' named high '))).toBe(true)
    expect(files.some(f => f.path === '/nao-usar')).toBe(false)
    await ui.unmount()
  })

  test('variáveis novas vazias prevalecem sobre as antigas', async ($, on) => {
    engine(on, { IPM_EFFORT_LOG: '', IPM_EFFORT_MODEL_UI: '', EFFORTLESS_LOG: '1', EFFORTLESS_MODEL_UI: '1' })
    mock.clock(on)
    const files = recordWrites(on)
    const ui = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'terminal', ...BAND })
    expect(await ui.find({ key: 'm-opus' })).toBeUndefined()
    await submitLog($, 'effort high')
    expect(files.filter(f => f.path.endsWith('.log'))).toEqual([])
    await ui.unmount()
  })

  test('o guia normaliza passos antigos antes de desenhar', () => {
    expect(passoDoGuia('pick')).toBe('perfil')
    expect(passoDoGuia('handoff')).toBe('look')
    expect(passoDoGuia(null)).toBeNull()
  })
})
