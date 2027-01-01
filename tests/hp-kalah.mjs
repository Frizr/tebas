// Kalah karena tenaga habis: pemain tidak mengayun sama sekali. node tests/hp-kalah.mjs <folder gambar>
import assert from 'node:assert/strict'
import { ok, open, wait } from './hp-robot.mjs'
const r = await open(process.argv[2] ?? 'hp-gambar'), { pc, hp, S, until, shot } = r
try {
  await r.join(); await until(pc, () => uji().scene === 'menu' && uji().open); await wait(300)
  await r.pick('Play'); await r.pick('Free tracks'); await r.pick('Black Diamond'); await until(pc, () => uji().page === 'level'); await r.pick('Hard'); await until(pc, () => ['muat', 'main'].includes(uji().scene)); await wait(400); await pc.mouse.click(300, 760); await until(pc, () => uji().scene === 'main', null, 20000); await r.shakes(); await r.rest()
  const start = (await S()).energy; assert.ok(start > .4); await until(pc, () => uji().game?.count.miss >= 1, null, 20000); await wait(60); await shot('a1-meleset'); const one = await S(); assert.ok(one.energy < start); assert.ok((await r.shakes()).some(p => p.length === 3 && p[0] === 45), 'getar meleset'); ok('satu meleset: tenaga turun, HP bergetar putus-putus')
  await until(pc, () => uji().energy < .25, null, 20000); await wait(400); await shot('a2-gawat'); assert.ok((await S()).life < .95); ok('tenaga hampir habis: dunianya meredup')
  await until(pc, () => uji().dead, null, 20000); const t = (await S()).game.time; await wait(350); await shot('a3-runtuh'); assert.ok((await r.shakes()).some(p => p[0] === 600), 'getar kalah'); await until(pc, () => uji().scene === 'hasil', null, 5000); await wait(1100); await shot('a4-gagal')
  assert.match(await pc.textContent('#judul'), /Failed/i); const end = await S(); console.log('kalah di detik', t.toFixed(1), JSON.stringify(end.game.count), end.items); assert.ok(t > 5 && t < 40); ok('tenaga habis: lagu berhenti, layar bilang gagal')
  await r.pick(end.items[0]); await until(pc, () => uji().scene === 'main' && !uji().dead, null, 15000); const again = await S(); assert.ok(again.energy >= start - .01 && again.life > .5); ok('coba lagi: tenaga penuh seperti awal')
  // Losing: Off (dipakai juga oleh lompatan uji): tenaga boleh habis, lagunya jalan terus.
  await pc.evaluate(() => coba(1, 'hard')); await until(pc, () => uji().scene === 'main' && uji().game.time < 2, null, 15000); await pc.evaluate(() => lompat(20)); await until(pc, () => uji().game?.count.miss >= 11, null, 30000); assert.equal((await S()).scene, 'main'); assert.ok(!(await S()).dead); ok('Losing Off: lagu tetap jalan')
  assert.deepEqual(r.bad, []); ok('console bersih')
} catch (e) { await r.fail(e) } finally { await r.b.close(); process.exit(process.exitCode ?? 0) }
