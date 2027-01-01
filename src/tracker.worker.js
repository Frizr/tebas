import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

// Pustaka ini mencoba mengirim statistik pemakaian ke Google setiap 60 detik. CSP halaman tidak berlaku di worker,
// jadi permintaan ke luar ditolak di sini. Server lokal juga mengirim CSP untuk berkas worker.
const load = self.fetch.bind(self)
self.fetch = (target, options) => new URL(target?.url ?? target, self.location.href).origin === self.location.origin ? load(target, options) : Promise.reject(new TypeError('Koneksi ke luar diblokir'))

let tracker
const make = async delegate => HandLandmarker.createFromOptions(
  await FilesetResolver.forVisionTasks(new URL('/pelacak', self.location.origin).href, true),
  {
    baseOptions: { modelAssetPath: '/pelacak/hand_landmarker.task', delegate },
    canvas: new OffscreenCanvas(1, 1),
    runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: .45, minHandPresenceConfidence: .35, minTrackingConfidence: .3
  })

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      let delegate = 'GPU'
      try { tracker = await make('GPU') } catch { delegate = 'CPU'; tracker = await make('CPU') }
      // Frame kosong pertama menyiapkan shader, supaya tangan pertama tidak tersendat.
      const blank = new OffscreenCanvas(64, 64); blank.getContext('2d').fillRect(0, 0, 64, 64)
      tracker.detectForVideo(blank, 1)
      self.postMessage({ type: 'ready', delegate })
    } catch (error) { self.postMessage({ type: 'error', message: String(error?.message ?? error) }) }
    return
  }
  const began = performance.now()
  let hand = null
  try { hand = tracker.detectForVideo(data.frame, data.at).landmarks[0] ?? null } finally { data.frame.close() }
  self.postMessage({ type: 'hand', hand, seen: data.seen, cost: performance.now() - began })
}
