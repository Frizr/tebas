// Gerbang masuk. Satu-satunya jalan ke 'masuk' adalah kamera menyala lalu telapak ditahan.
// tutup: kamera mati | minta: menunggu izin | cari: kamera nyala, tangan dicari | arah: kamera ini baru, kiri-kanannya dipelajari | masuk: menu utama
export const HOLD_MS = 900

export const initialGate = { state: 'tutup', hold: 0, error: null }

export function gate(now, event) {
  switch (event.type) {
    case 'start':
      return now.state === 'tutup' ? { state: 'minta', hold: 0, error: null } : now
    case 'granted':
      return now.state === 'minta' ? { ...now, state: 'cari' } : now
    case 'failed':
      return { state: 'tutup', hold: 0, error: event.reason }
    case 'leave':
      return initialGate
    case 'palm': {
      if (now.state !== 'cari') return now
      // Telapak yang berkedip satu frame tidak menghapus semua kemajuan.
      const hold = Math.max(0, Math.min(HOLD_MS, now.hold + (event.open ? event.dt : -event.dt * 2)))
      return hold >= HOLD_MS ? { state: event.known === false ? 'arah' : 'masuk', hold, error: null } : { ...now, hold }
    }
    case 'swipe':
      return now.state === 'arah' ? { ...now, state: 'masuk' } : now
    default:
      return now
  }
}

// Alasan gagal dari getUserMedia, dalam kata yang bisa ditindaklanjuti.
export function cameraReason(error) {
  const reasons = {
    NotAllowedError: 'Camera access was denied. Click the camera icon in the address bar, allow it, then try again.',
    SecurityError: 'The browser blocked the camera. Open the game through localhost.',
    NotFoundError: 'No camera found. Plug in a webcam, then try again.',
    OverconstrainedError: "This camera can't be used. Try another webcam.",
    NotReadableError: 'Another app is using the camera. Close it, then try again.',
    AbortError: "The camera didn't start. Try again.",
    Ended: 'The camera disconnected. Reconnect it to get back in.',
    Tracker: 'Hand tracking failed to load. Reload this page.'
  }
  return reasons[error?.name ?? error] ?? "The camera didn't start. Try again."
}
