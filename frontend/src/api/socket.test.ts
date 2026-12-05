import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Hello, ServerMessage } from '../types/index.ts'
import { createLiveTransport, type SocketLike } from './socket.ts'
import type { LiveHandlers, LiveStatus } from './types.ts'

class FakeSocket implements SocketLike {
  static all: FakeSocket[] = []
  readyState = 0
  sent: string[] = []
  closed = false
  onopen: SocketLike['onopen'] = null
  onmessage: SocketLike['onmessage'] = null
  onclose: SocketLike['onclose'] = null
  onerror: SocketLike['onerror'] = null

  constructor() {
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close() {
    this.closed = true
    this.readyState = 3
  }
  open() {
    this.readyState = 1
    this.onopen?.({})
  }
  receive(message: ServerMessage | string) {
    this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) })
  }
  drop(code = 1006) {
    this.readyState = 3
    this.onclose?.({ code })
  }
}

const hello: Hello = { type: 'hello', role: 'player', token: 'tok' }
const ping: ServerMessage = { type: 'ping', at: 1, data: {} }

function setup() {
  const messages: ServerMessage[] = []
  const statuses: LiveStatus[] = []
  const rejected = vi.fn()
  const handlers: LiveHandlers = {
    onMessage: (message) => messages.push(message),
    onStatus: (status) => statuses.push(status),
    onRejected: rejected,
  }
  const transport = createLiveTransport({
    url: 'ws://test/api/ws',
    createSocket: () => new FakeSocket(),
    random: () => 1,
  })
  const connection = transport.connect(hello, handlers)
  return { messages, statuses, rejected, connection }
}

const latest = () => FakeSocket.all[FakeSocket.all.length - 1]

beforeEach(() => {
  vi.useFakeTimers()
  FakeSocket.all = []
})
afterEach(() => vi.useRealTimers())

describe('live connection', () => {
  it('sends hello first and is open once the server speaks', () => {
    const { statuses, messages } = setup()
    expect(statuses).toEqual(['connecting'])

    latest().open()
    expect(JSON.parse(latest().sent[0])).toEqual(hello)
    expect(statuses).toEqual(['connecting'])

    latest().receive(ping)
    expect(statuses).toEqual(['connecting', 'open'])
    expect(messages).toEqual([ping])
  })

  it('ignores frames that are not messages', () => {
    const { messages } = setup()
    latest().open()
    latest().receive('not json')
    latest().receive('{"no":"type"}')
    expect(messages).toEqual([])
  })

  it('reconnects with a growing delay after a drop', () => {
    const { statuses } = setup()
    latest().open()
    latest().receive(ping)

    latest().drop()
    expect(statuses.at(-1)).toBe('reconnecting')
    expect(FakeSocket.all).toHaveLength(1)

    vi.advanceTimersByTime(499)
    expect(FakeSocket.all).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(FakeSocket.all).toHaveLength(2)

    // No message arrived on the second socket, so the next wait is longer.
    latest().drop()
    vi.advanceTimersByTime(999)
    expect(FakeSocket.all).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect(FakeSocket.all).toHaveLength(3)
  })

  it('starts the delay over once a connection works', () => {
    setup()
    latest().drop()
    vi.advanceTimersByTime(500)
    latest().drop()
    vi.advanceTimersByTime(1000)
    latest().open()
    latest().receive(ping)

    latest().drop()
    vi.advanceTimersByTime(500)
    expect(FakeSocket.all).toHaveLength(4)
  })

  it('caps the delay', () => {
    setup()
    for (let i = 0; i < 10; i++) {
      latest().drop()
      vi.advanceTimersByTime(8000)
    }
    const count = FakeSocket.all.length
    latest().drop()
    vi.advanceTimersByTime(8000)
    expect(FakeSocket.all).toHaveLength(count + 1)
  })

  it('replaces a connection that goes silent', () => {
    const { statuses } = setup()
    latest().open()
    latest().receive(ping)
    const first = latest()

    vi.advanceTimersByTime(24_999)
    expect(first.closed).toBe(false)
    vi.advanceTimersByTime(1)
    expect(first.closed).toBe(true)
    expect(statuses.at(-1)).toBe('reconnecting')

    vi.advanceTimersByTime(500)
    expect(FakeSocket.all).toHaveLength(2)
  })

  it('does not count a silent wait for the first message as silence forever', () => {
    setup()
    latest().open()
    vi.advanceTimersByTime(25_000)
    vi.advanceTimersByTime(500)
    expect(FakeSocket.all).toHaveLength(2)
  })

  it('replaces a socket that never opens', () => {
    setup()
    const first = latest()
    vi.advanceTimersByTime(25_000)
    expect(first.closed).toBe(true)
    vi.advanceTimersByTime(500)
    expect(FakeSocket.all).toHaveLength(2)
  })

  it('gives up and tells the app when the token is refused', () => {
    const { rejected, statuses } = setup()
    latest().open()
    latest().drop(4401)
    vi.advanceTimersByTime(60_000)
    expect(rejected).toHaveBeenCalledOnce()
    expect(statuses.at(-1)).toBe('closed')
    expect(FakeSocket.all).toHaveLength(1)
  })

  it('does not retry a malformed hello', () => {
    const { rejected } = setup()
    latest().drop(4400)
    vi.advanceTimersByTime(60_000)
    expect(rejected).not.toHaveBeenCalled()
    expect(FakeSocket.all).toHaveLength(1)
  })

  it('stays closed after close', () => {
    const { connection, statuses } = setup()
    latest().open()
    connection.close()
    expect(latest().closed).toBe(true)
    expect(statuses.at(-1)).toBe('closed')
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.all).toHaveLength(1)
  })

  describe('wake', () => {
    it('leaves a connection that is still talking alone', () => {
      const { connection } = setup()
      latest().open()
      latest().receive(ping)
      vi.advanceTimersByTime(5_000)
      connection.wake()
      expect(FakeSocket.all).toHaveLength(1)
    })

    it('replaces one that has been quiet too long, at once', () => {
      const { connection } = setup()
      latest().open()
      latest().receive(ping)
      vi.advanceTimersByTime(13_000)
      connection.wake()
      expect(FakeSocket.all).toHaveLength(2)
      expect(FakeSocket.all[0].closed).toBe(true)
    })

    it('does not let the old timer of the replaced connection kill the new one', () => {
      const { connection } = setup()
      latest().open()
      latest().receive(ping)
      vi.advanceTimersByTime(13_000)
      connection.wake()
      const second = latest()

      // The old connection's silence timer would fire 12 s from now.
      vi.advanceTimersByTime(12_500)
      expect(second.closed).toBe(false)
      expect(FakeSocket.all).toHaveLength(2)
    })

    it('connects at once while waiting to retry', () => {
      const { connection } = setup()
      latest().drop()
      connection.wake()
      expect(FakeSocket.all).toHaveLength(2)
      // The retry that was waiting is gone: no third socket until the second one is given up on.
      vi.advanceTimersByTime(20_000)
      expect(FakeSocket.all).toHaveLength(2)
    })
  })
})
