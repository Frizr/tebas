// Semua dari HP: OK, kembali, jeda, menunjuk lantai, dan menulis lirik. node tests/hp-kendali.mjs <folder gambar>
import assert from 'node:assert/strict'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { HOME, ok, open, wait } from './hp-robot.mjs'
const file = new URL('../lagu/watson.lrc', import.meta.url), mine = !existsSync(file), r = await open(process.argv[2] ?? 'hp-gambar'), { pc, hp, S, until, shot, link } = r
const floor = (hold = 1100) => hp.evaluate(hold => { const T = performance.timeOrigin + performance.now(), g = gerak(T); window.keys = [[T, ...g], [T + 380, 0, -74], [T + 380 + hold, 0, -74], [T + 800 + hold, 0, 6]] }, hold), at = page => until(pc, p => uji().page === p && uji().open && uji().scene !== 'main', page)
try {
  await hp.goto(link); await until(pc, () => uji().stage === 'buka'); await r.sensor(); await r.shakes(); await hp.click('#go'); await until(hp, () => shakes.length > 0); const first = await r.shakes(); assert.ok(first.some(p => p[0] >= 200), `getar uji: ${JSON.stringify(first)}`); ok('Start: HP langsung bergetar panjang sebagai uji')
  await until(pc, () => uji().stage === 'sama'); await r.felt(); await wait(500); await hp.touchscreen.tap(190, 500); await until(pc, () => uji().stage === 'main'); await at('utama'); await until(hp, () => !document.querySelector('#ok').hidden); await wait(300); await shot('m0-hp-menu', hp)
  const set = (await S()).set; await r.aim('Settings'); await until(hp, () => document.querySelector('#item').textContent === 'Settings'); await hp.tap('#ok'); await at('atur'); assert.equal((await S()).set, set); ok('ketuk layar HP = OK, arah pedang tidak tergeser')
  await hp.tap('#back'); await at('utama'); ok('tombol Back di HP'); await r.rest(); await wait(500); await hp.tap('#line'); await until(pc, n => uji().set === n + 1, set); assert.equal((await S()).page, 'utama'); ok('tombol Straighten meluruskan tanpa memilih')
  await r.aim('Settings'); await hp.tap('#ok'); await at('atur'); await floor(); await at('utama'); ok('menunjuk lantai = kembali'); await wait(900)
  // Tanpa klik di laptop: lagu perlu izin suara, jadi uji ini mengklik sekali saja.
  await pc.mouse.click(5, 400); await until(pc, () => uji().sound === 'running')
  await r.aim('Play'); await hp.tap('#ok'); await at('lagu'); await r.aim('In Love With Myself'); await hp.tap('#ok'); await at('level'); await r.aim('Easy'); await hp.tap('#ok'); await until(pc, () => uji().scene === 'main' && uji().game?.time > .5, null); assert.ok(!await hp.isHidden('#pause')); await shot('m0-hp-main', hp)
  await until(pc, () => uji().words > 0, null, 25000).catch(() => {}); await wait(700); await shot('m0-seruan'); assert.ok((await S()).lines > 8, 'seruan'); ok('lagu tanpa lirik tetap punya kata di panggung')
  await floor(500); await wait(1500); assert.equal((await S()).scene, 'main'); ok('lewat lantai sebentar tidak menjeda')
  await floor(); await until(pc, () => uji().scene === 'jeda', null, 4000); ok('menunjuk lantai = jeda'); await at('jeda'); await wait(700); await hp.tap('#back'); await until(pc, () => uji().scene === 'main'); ok('Back di layar jeda = lanjut'); await until(hp, () => !document.querySelector('#pause').hidden); await hp.tap('#pause'); await at('jeda'); await r.aim('Menu'); await hp.tap('#ok'); await at('utama'); ok('jeda, lanjut, dan keluar tanpa menyentuh laptop')

  // Lirik buatan sendiri, ditempel di laptop, diberi waktu dari HP.
  if (mine) {
    await r.aim('Lyrics'); await hp.tap('#ok'); await at('lirik'); await r.aim('Watson'); await hp.tap('#ok'); await until(pc, () => uji().writer === 'tulis'); await pc.fill('textarea', 'blue lamp on the pier\ncount the slow ships\ngone by four'); await shot('m0-tulis'); await pc.click('#simpan'); await until(pc, () => uji().writer === 'ketuk'); await wait(2600); await shot('m0-ketuk'); await until(hp, () => !document.querySelector('#ok').hidden); await shot('m0-hp-ketuk', hp)
    await hp.tap('#ok'); await wait(900); await hp.tap('#ok'); await wait(500); await hp.tap('#back'); await wait(1800); assert.equal(await pc.textContent('#kini'), 'count the slow ships'); await hp.tap('#ok'); await wait(700); await hp.tap('#ok'); await until(pc, () => uji().writer === null)
    const text = readFileSync(file, 'utf8'); console.log(text.trim().replaceAll('\n', ' | ')); assert.match(text, /^\[00:0\d\.\d\d\]blue lamp on the pier\n\[00:0\d\.\d\d\]count the slow ships\n\[00:0\d\.\d\d\]gone by four\n$/); ok('lirik ditempel, diberi waktu dari HP, tersimpan'); await at('lirik'); assert.match(await pc.textContent('#items'), /Added/i); await wait(700); await shot('m0-lirik'); ok('menu lirik menunjukkan Added')
  } else console.log('LEWAT menulis lirik: watson.lrc milik pemain sudah ada')
  const put = (url, origin) => fetch(url, { method: 'PUT', headers: { origin }, body: 'x' }).then(x => x.status); assert.deepEqual(await Promise.all([put(HOME + 'lagu/watson.lrc', 'https://jahat.example'), put(HOME + 'lagu/..%2fpackage.lrc', 'http://127.0.0.1:4196'), put(HOME + 'lagu/baru.lrc', 'http://127.0.0.1:4196')]), [403, 403, 403]); const door = await hp.context().request.put(new URL('lagu/watson.lrc', link).href, { data: 'x' }); assert.ok(door.status() >= 400); ok('lirik hanya bisa disimpan dari halaman game di laptop ini')
  assert.deepEqual(r.outside, []); assert.deepEqual(r.bad, []); ok('console bersih')
} catch (e) { await r.fail(e) } finally { if (mine) for (const f of [file, new URL('watson.lrc.lama', file)]) rmSync(f, { force: true }); await r.b.close(); process.exit(process.exitCode ?? 0) }
