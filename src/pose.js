// Pose tangan dalam panjang telapak, berpusat di buku jari, sudah dicerminkan seperti di layar (y ke bawah).
export const OPEN = [[0,1],[-.28,.82],[-.5,.56],[-.68,.32],[-.84,.12],[-.22,.02],[-.32,-.36],[-.38,-.62],[-.43,-.86],[.05,-.03],[.04,-.47],[.03,-.76],[.02,-1.03],[.28,.03],[.35,-.36],[.39,-.63],[.42,-.88],[.48,.16],[.6,-.12],[.69,-.32],[.77,-.52]]
export const TWO = [[-0.33,0.96],[-0.03,0.71],[0.09,0.35],[-0.04,0.02],[-0.24,-0.14],[0.11,0.02],[0.18,-0.40],[0.21,-0.65],[0.21,-0.87],[-0.11,-0.02],[-0.04,-0.45],[0.01,-0.72],[0.04,-0.97],[-0.35,0.02],[-0.37,-0.27],[-0.30,-0.12],[-0.25,0.05],[-0.58,0.12],[-0.59,-0.13],[-0.51,-0.06],[-0.44,0.08]]
export const FIST = [[-0.28,0.98],[-0.06,0.72],[0.00,0.47],[-0.15,0.22],[-0.32,0.03],[0.14,0.00],[0.07,-0.13],[-0.06,-0.14],[-0.22,-0.12],[-0.14,-0.00],[-0.24,-0.26],[-0.33,-0.12],[-0.39,0.05],[-0.40,0.05],[-0.53,-0.04],[-0.50,0.27],[-0.44,0.49],[-0.64,0.19],[-0.74,0.07],[-0.66,0.30],[-0.56,0.48]]
// Pasangan titik yang membentuk tulang, untuk gambar di atas kamera.
export const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]]
export const blendPose = (a, b, k) => a.map(([x, y], i) => [x + (b[i][0] - x) * k, y + (b[i][1] - y) * k])
// Memutar tangan pada pergelangan, seperti tebasan pemain.
export function swingPose(pose, degrees) { const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [ox, oy] = pose[0]; return pose.map(([x, y]) => [ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c]) }
// 42 angka dari Motion menjadi titik layar dalam panjang telapak.
export function local(p, aspect) {
  const d = (a, b) => Math.hypot((p[a * 2] - p[b * 2]) * aspect, p[a * 2 + 1] - p[b * 2 + 1]), s = Math.max(.02, d(0, 9), d(5, 17) * 1.25), cx = (p[10] + p[18]) / 2, cy = (p[11] + p[19]) / 2
  return Array.from({ length: 21 }, (_, i) => [-(p[i * 2] - cx) * aspect / s, (p[i * 2 + 1] - cy) / s])
}
