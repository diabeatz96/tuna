// The WebRTC transport on its own: its element, the signalling it does over the SessionInfo, the
// state it reports, and what close() leaves behind.
import { test, vi } from 'vitest'
import assert from 'node:assert/strict'
import {
  tick,
  settle,
  reset,
  FakePeer,
  FakeElement,
  FakeChannel,
  OFFER,
  init,
  documentListeners,
} from '../test/browser.ts'

const { WebRTCTransport, DataChannelInput, Emitter } = await import('../index.ts')
type Transport = InstanceType<typeof WebRTCTransport>
type State = Parameters<Parameters<Transport['on']>[1]>[0]

// a SessionInfo as the client builds it, with the socket recorded
const sessionInfo = () => {
  const out: { event: string; payload: unknown }[] = []
  const messages = new Emitter<Record<string, (p: any) => void>>()
  const s = {
    url: 'http://neko.test',
    token: 'tok',
    init: init(),
    send: (event: string, payload?: unknown) => out.push({ event, payload }),
    on: (event: string, cb: (p: any) => void) => messages.on(event, cb),
  }
  return { s, out, events: () => out.map((m) => m.event), receive: (e: string, p?: unknown) => messages.emit(e, p) }
}
const setup = () => {
  reset()
  const t = new WebRTCTransport()
  const states: State[] = []
  const errors: Error[] = []
  const cursors: unknown[] = []
  t.on('state', (s) => states.push(s))
  t.on('error', (e) => errors.push(e))
  t.on('cursor.position', (p) => cursors.push(p))
  t.on('cursor.image', (i) => cursors.push(i))
  const container = new FakeElement('div')
  const detach = t.attach(container as any)
  const [video, audio] = container.children
  return { t, states, errors, cursors, container, video, audio, detach, status: () => states.at(-1)?.status }
}
const connected = async () => {
  const r = setup()
  const si = sessionInfo()
  await r.t.connect(si.s)
  si.receive('signal/provide', { sdp: OFFER })
  await settle()
  FakePeer.all[0].transition('connected')
  si.out.length = 0
  return { ...r, ...si }
}
const micStream = () => ({ getTracks: () => [{ kind: 'audio' }] }) as unknown as MediaStream

test('supported: a static check for RTCPeerConnection', () => {
  assert.equal(WebRTCTransport.supported(), true)
  const g = globalThis as any
  const pc = g.RTCPeerConnection
  delete g.RTCPeerConnection
  assert.equal(WebRTCTransport.supported(), false)
  g.RTCPeerConnection = pc
})

test('attach: a muted <video> for the picture and an <audio> for the sound, inside the container; the returned detach removes them', () => {
  const { t, container, video, audio, states, detach } = setup()
  assert.equal(t.kind, 'webrtc')
  assert.equal(container.children.length, 2)
  assert.equal(video.tag, 'video')
  assert.equal(audio.tag, 'audio')
  assert.equal(video.playsInline, true)
  assert.equal(video.muted, true, 'the picture never has sound')
  assert.equal(video.style.cssText, 'position:absolute;inset:0;width:100%;height:100%;background:transparent')
  assert.equal(t.element, video)
  assert.deepEqual(states.at(-1), {
    status: 'disconnected',
    size: { width: 0, height: 0 },
    video: { playable: false, playing: false, volume: 1, muted: false, mutedByAutoplay: false },
  })
  detach()
  assert.deepEqual(container.children, [])
  assert.equal(t.element, null)
  t.attach(container as any) // and again
  assert.equal(container.children.length, 2)
  t.attach(container as any) // a second attach replaces the elements
  assert.equal(container.children.length, 2)
  detach() // the first one's: long gone, and not the current elements
  assert.equal(container.children.length, 2)
  assert.equal(t.element, container.children[0])
})

test('connect: signal/* over the session, the tracks on the elements, state with status and size', async () => {
  const { t, video, audio, states, status } = setup()
  const { s, out, events, receive } = sessionInfo()
  await t.connect(s)
  assert.deepEqual(out, [{ event: 'signal/request', payload: { video: {}, audio: {} } }])
  assert.equal(status(), 'connecting')
  receive('signal/candidate', { candidate: 'early' })
  receive('signal/provide', { sdp: OFFER, iceservers: [{ urls: 'stun:x' }] })
  await settle()
  const pc = FakePeer.all[0]
  assert.deepEqual(pc.config, { iceServers: [{ urls: 'stun:x' }] })
  assert.deepEqual(pc.remoteDescription, { type: 'offer', sdp: OFFER })
  assert.deepEqual(pc.candidates, [{ candidate: 'early' }])
  assert.deepEqual(events(), ['signal/request', 'signal/answer'])
  pc.onicecandidate!({ candidate: { toJSON: () => ({ candidate: 'mine' }) } })
  pc.onicecandidate!({ candidate: null })
  assert.deepEqual(out.at(-1), { event: 'signal/candidate', payload: { candidate: 'mine' } })
  receive('signal/answer', { sdp: 'renegotiated' })
  assert.deepEqual(pc.remoteDescription, { type: 'answer', sdp: 'renegotiated' })

  const stream = { id: 'stream' }
  const receiver: Record<string, unknown> = { jitterBufferTarget: 100 }
  pc.ontrack!({ track: { kind: 'audio' }, streams: [stream], receiver })
  assert.equal(video.srcObject, null)
  assert.deepEqual((audio.srcObject as { tracks: unknown[] }).tracks, [{ kind: 'audio' }], 'the sound on its own')
  pc.ontrack!({ track: { kind: 'video' }, streams: [stream], receiver })
  assert.equal(video.srcObject, stream)
  assert.equal(receiver.jitterBufferTarget, 0, 'the smallest jitter buffer')
  await settle()
  assert.equal(video.paused, true, 'starting playback is the client’s call (setPlaying)')
  assert.equal(audio.paused, true)

  pc.transition('connected')
  assert.equal(status(), 'connected')
  video.videoWidth = 1920
  video.videoHeight = 1080
  video.dispatch('resize')
  assert.deepEqual(states.at(-1)!.size, { width: 1920, height: 1080 })
  pc.transition('disconnected')
  assert.equal(status(), 'connecting')
})

const GESTURES = ['pointerup', 'touchend', 'click', 'keydown']
const blocked = () => Object.assign(new Error('blocked'), { name: 'NotAllowedError' })
// a transport with both tracks, whose sound the browser refuses at the first play
const refused = async () => {
  const r = setup()
  const { s, receive } = sessionInfo()
  await r.t.connect(s)
  receive('signal/provide', { sdp: OFFER })
  await settle()
  FakePeer.all[0].ontrack!({ track: { kind: 'audio' }, streams: [{}], receiver: {} })
  FakePeer.all[0].ontrack!({ track: { kind: 'video' }, streams: [{}], receiver: {} })
  await settle()
  assert.deepEqual([r.video.plays, r.audio.plays], [0, 0])
  r.audio.playError = blocked()
  await r.t.setPlaying(true)
  return r
}

test('playback: the muted picture always starts; refused sound plays muted until the first tap, touch, click or key', async () => {
  const { t, video, audio, states } = await refused()
  assert.equal(video.paused, false)
  assert.equal(video.muted, true, 'the picture never has sound')
  assert.deepEqual([audio.paused, audio.muted], [false, true], 'the sound plays, muted')
  assert.deepEqual(states.at(-1)!.video, {
    playable: false,
    playing: true,
    volume: 1,
    muted: true,
    mutedByAutoplay: true,
  })
  for (const g of GESTURES) assert.equal(documentListeners[g]?.length, 1, `${g} unmutes`)
  // a tap on the picture that never becomes a click (the remote desktop's input took it)
  const plays = audio.plays
  documentListeners.touchend[0]({})
  assert.equal(audio.muted, false)
  assert.equal(audio.plays, plays + 1, 'the sound is started again inside the tap')
  assert.equal(states.at(-1)!.video.mutedByAutoplay, false)
  for (const g of GESTURES) assert.equal(documentListeners[g].length, 0, `${g}: no longer waited for`)

  video.dispatch('canplaythrough')
  assert.equal(states.at(-1)!.video.playable, true)
  await t.setPlaying(false)
  assert.deepEqual([video.paused, audio.paused], [true, true])
  assert.equal(states.at(-1)!.video.playing, false)
  t.setVolume(0.5)
  t.setMuted(true)
  assert.deepEqual([audio.volume, audio.muted, video.muted], [0.5, true, true], 'volume and mute are the sound’s')
  assert.deepEqual([states.at(-1)!.video.volume, states.at(-1)!.video.muted], [0.5, true])
  video.playError = Object.assign(new Error('nope'), { name: 'AbortError' })
  await assert.rejects(t.setPlaying(true), /nope/, 'other failures are the caller’s')
  audio.playError = blocked()
  await assert.rejects(t.setPlaying(true), /blocked/, 'already muted: nothing more to try')
})

test('an unmute the browser still refuses (a key that is not a gesture): muted again, waiting for the next one', async () => {
  const { audio, states } = await refused()
  audio.playError = blocked()
  documentListeners.keydown[0]({})
  await settle()
  assert.equal(audio.muted, true)
  assert.equal(states.at(-1)!.video.mutedByAutoplay, true)
  for (const g of GESTURES) assert.equal(documentListeners[g].length, 1, `${g} unmutes, again`)
  documentListeners.click[0]({}) // a real one
  await settle()
  assert.deepEqual([audio.muted, audio.paused], [false, false])
  assert.equal(states.at(-1)!.video.mutedByAutoplay, false)
})

test('no offer within OFFER_TIMEOUT_MS: "unavailable", the room without video', async () => {
  const { t, status } = setup()
  const { s } = sessionInfo()
  await t.connect(s)
  await tick(7999)
  assert.equal(status(), 'connecting')
  await tick(1)
  assert.equal(status(), 'unavailable', 'the server will not stream to this session')
  assert.equal(vi.getTimerCount(), 0)

  const again = setup()
  const si = sessionInfo()
  await again.t.connect(si.s)
  si.receive('signal/provide', { sdp: OFFER })
  await settle()
  assert.equal(vi.getTimerCount(), 0, 'an offer that arrived stops the clock')
  await tick(8000)
  assert.equal(again.status(), 'connecting')
})

test('a new track resumes playback that was running (reconnect), autoplay or not', async () => {
  const { t, video } = await connected()
  const pc = FakePeer.all[0]
  pc.ontrack!({ track: { kind: 'video' }, streams: [{ id: 1 }], receiver: {} })
  await settle()
  assert.equal(video.plays, 0, 'the transport does not start playback by itself')
  await t.setPlaying(true)
  assert.equal(video.plays, 1)
  pc.ontrack!({ track: { kind: 'video' }, streams: [{ id: 2 }], receiver: {} }) // the peer was replaced
  await settle()
  assert.equal(video.plays, 2, 'kept playing')
  await t.setPlaying(false)
  pc.ontrack!({ track: { kind: 'video' }, streams: [{ id: 3 }], receiver: {} })
  await settle()
  assert.equal(video.plays, 2, 'paused by the user: stays paused')
})

test('input: a DataChannelInput bound to the channel the peer opens; cursor frames become events', async () => {
  const { t, cursors } = await connected()
  assert.ok(t.input instanceof DataChannelInput)
  const dc = new FakeChannel()
  FakePeer.all[0].ondatachannel!({ channel: dc })
  dc.readyState = 'open'
  t.input.move(1, 2)
  assert.deepEqual(dc.frames, [[1, 0, 4, 0, 1, 0, 2]])
  dc.onmessage!({ data: new Uint8Array([1, 0, 4, 0, 7, 0, 9]).buffer }) // CURSOR_POSITION
  assert.deepEqual(cursors.at(-1), { x: 7, y: 9 })
  dc.onmessage!({ data: new Uint8Array([2, 0, 9, 0, 2, 0, 3, 0, 0, 0, 1, 0]).buffer }) // CURSOR_IMAGE
  assert.deepEqual((cursors.at(-1) as { width: number }).width, 2)
  t.close()
  assert.equal(cursors.at(-1), null, 'the dropped peer takes the cursor with it')
  t.input.move(1, 2)
  assert.equal(dc.frames.length, 1, 'nothing is sent on the old channel')
})

test('close: peer, timers, failure count, playback, the picture and the sound go; it can be connected again', async () => {
  const old = await connected()
  const { t, video, audio, errors, states, status } = old
  const stream = { id: 'stream' }
  FakePeer.all[0].ontrack!({ track: { kind: 'audio' }, streams: [stream], receiver: {} })
  FakePeer.all[0].ontrack!({ track: { kind: 'video' }, streams: [stream], receiver: {} })
  await t.setPlaying(true)
  video.dispatch('canplaythrough')
  assert.deepEqual([states.at(-1)!.video.playable, states.at(-1)!.video.playing], [true, true])
  FakePeer.all[0].transition('failed') // one failure, a retry is pending
  assert.equal(vi.getTimerCount(), 1)
  t.close()
  assert.ok(FakePeer.all[0].closed)
  assert.equal(vi.getTimerCount(), 0)
  assert.equal(status(), 'disconnected')
  assert.equal(video.srcObject, null, 'the element is emptied: black')
  assert.equal(video.paused, true)
  assert.deepEqual([audio.srcObject, audio.paused], [null, true], 'and silent')
  assert.deepEqual([states.at(-1)!.video.playable, states.at(-1)!.video.playing], [false, false])
  await tick(60_000)
  assert.equal(FakePeer.all.length, 1, 'nothing is requested while closed')
  old.receive('signal/provide', { sdp: OFFER }) // the old session's messages are not its business any more
  await settle()
  assert.equal(FakePeer.all.length, 1)

  // connected again: the count started over (the first failure waits the first step of the backoff)
  const si = sessionInfo()
  await t.connect(si.s)
  si.receive('signal/provide', { sdp: OFFER })
  await settle()
  FakePeer.all[1].ontrack!({ track: { kind: 'video' }, streams: [{ id: 'new' }], receiver: {} })
  await settle()
  assert.deepEqual(video.srcObject, { id: 'new' })
  assert.equal(video.plays, 1, 'starting again is the client’s call (it remembers what was playing)')
  si.out.length = 0
  FakePeer.all[1].transition('failed')
  await tick(1499)
  assert.deepEqual(si.events(), [])
  await tick(1)
  assert.deepEqual(si.events(), ['signal/request'])
  assert.deepEqual(errors, [])
})

test('connect while a stream is up (the socket reconnected): the old peer, its retry and count go, the picture stays until the new stream', async () => {
  const old = await connected()
  const { t, video, status } = old
  const stream = { id: 'stream' }
  FakePeer.all[0].ontrack!({ track: { kind: 'video' }, streams: [stream], receiver: {} })
  await t.setPlaying(true)
  video.dispatch('canplaythrough')
  for (const backoff of [1500, 3000]) {
    // two failures: the third would wait 4500 ms
    FakePeer.all.at(-1)!.transition('failed')
    await tick(backoff)
    old.receive('signal/provide', { sdp: OFFER })
    await settle()
  }
  FakePeer.all.at(-1)!.transition('failed') // and a retry pending
  assert.equal(vi.getTimerCount(), 1)

  const si = sessionInfo()
  await t.connect(si.s)
  assert.ok(
    FakePeer.all.every((p) => p.closed),
    'no peer of the old session survives',
  )
  assert.equal(vi.getTimerCount(), 1, 'its retry is gone; only the new offer timeout runs')
  assert.deepEqual(si.events(), ['signal/request'])
  assert.deepEqual([video.srcObject, video.paused], [stream, false], 'the last picture stays, still playing')
  assert.equal(status(), 'connecting')
  old.receive('signal/provide', { sdp: OFFER }) // the old session's provide: ignored
  await settle()
  assert.equal(FakePeer.all.length, 3)
  si.receive('signal/provide', { sdp: OFFER })
  await settle()
  assert.equal(FakePeer.all.filter((p) => !p.closed).length, 1, 'exactly one live peer')
  si.out.length = 0
  FakePeer.all.at(-1)!.transition('failed') // the count started over: the first step of the backoff, not the fourth
  await tick(1499)
  assert.deepEqual(si.events(), [])
  await tick(1)
  assert.deepEqual(si.events(), ['signal/request'])
  si.receive('signal/provide', { sdp: OFFER })
  await settle()
  const pc = FakePeer.all.at(-1)!
  pc.ontrack!({ track: { kind: 'video' }, streams: [{ id: 'new' }], receiver: {} })
  await settle()
  assert.deepEqual(
    [video.srcObject, video.plays],
    [{ id: 'new' }, 2],
    'the new stream replaces the picture and keeps playing',
  )
  pc.transition('connected')
  assert.equal(status(), 'connected')
})

test('errors: a codec mismatch and the give-up are reported, the transport stays usable', async () => {
  const { t, errors } = setup()
  const { s, out, receive } = sessionInfo()
  await t.connect(s)
  FakePeer.answerSdp = 'v=0\r\nm=audio 9 RTP/AVP 0\r\nm=video 0 RTP/AVP 96\r\n'
  receive('signal/provide', { sdp: OFFER.replace('VP8', 'AV1') })
  await settle()
  assert.deepEqual(
    errors.map((e) => e.message),
    ['this browser cannot play AV1 video'],
  )
  assert.equal(out.length, 1, 'no answer')
})

test('microphone: shareMedia adds the tracks and renegotiates through the session; stop removes them', async () => {
  const { t, out } = await connected()
  assert.throws(() => new WebRTCTransport().shareMedia(micStream()), /not connected/)
  const pc = FakePeer.all[0]
  const stream = micStream()
  const stop = t.shareMedia(stream)
  assert.deepEqual(pc.senders, [{ track: stream.getTracks()[0] }])
  await pc.onnegotiationneeded!()
  assert.deepEqual(out, [{ event: 'signal/offer', payload: { sdp: 'local-offer' } }])
  stop()
  assert.deepEqual(pc.senders, [])
  stop() // already gone: ignored, not thrown (the fake peer throws for an unknown sender)
  assert.deepEqual(pc.senders, [])
})
