import * as inertiaPackage from '@hono/inertia'
import { inertia, serializePage } from '@hono/inertia'
import { type Context, Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

type Errors = Record<string, string>

// 0.8.1 には always() がない。PR #2125 のソースで動かしたときだけ使う
const always: <T>(value: T) => T =
  (inertiaPackage as unknown as { always?: <T>(value: T) => T }).always ?? ((value) => value)

/**
 * token（URL の :token）で、エラーのときの返し方を切り替える。
 * - override: c.render の第3引数で URL を指定する
 * - override-noref: 同上 + Referrer-Policy: no-referrer
 * - default: URL を指定しない（Referer が使われる）
 * - default-noref: 同上 + Referrer-Policy: no-referrer
 * - redirect: errors を Cookie に入れて、送信元にリダイレクトする
 */
const app = new Hono()

// ブラウザから届いたリクエストと返した応答を記録し、確認用に /log で返す
// inertia() が 303 に直したあとの応答を記録するため、inertia() より先に登録する。
// check.js はシナリオを並列に動かすので、x-run ヘッダーごとに分ける
const logs = new Map<string, string[]>()
app.use(async (c, next) => {
  await next()
  const path = c.req.url.replace(new URL(c.req.url).origin, '')
  if (path === '/log') return
  const run = c.req.header('x-run') ?? ''
  if (!logs.has(run)) logs.set(run, [])
  logs.get(run)!.push(
    `${c.req.method} ${path} -> ${c.res.status} ${c.res.headers.get('Location') ?? ''} referer=${c.req.header('Referer') ?? '-'} only=${c.req.header('X-Inertia-Partial-Data') ?? '-'}`
  )
  if (path.includes('noref')) c.res.headers.set('Referrer-Policy', 'no-referrer')
})

app.use(
  inertia({
    version: '1',
    rootView: (page) => `<!DOCTYPE html>
<html lang="ja">
  <head>
    <meta charset="utf-8" />
    <title>inertia-errors</title>
    <script type="module" src="/src/client.tsx"></script>
  </head>
  <body>
    <script data-page="app" type="application/json">${serializePage(page)}</script>
    <div id="app"></div>
  </body>
</html>`,
  })
)

app.get('/log', (c) => c.json(logs.get(c.req.header('x-run') ?? '')?.splice(0) ?? []))

const isRedirect = (c: Context) => c.req.param('token') === 'redirect'

/** 上書きする方法と、Referer に任せる方法の差は、第3引数だけ */
const urlOption = (c: Context, url: string) =>
  c.req.param('token')!.startsWith('override') ? { url } : undefined

const flashErrors = (c: Context, path: string, errors: Errors) =>
  setCookie(c, 'errors', JSON.stringify(errors), { path, httpOnly: true, sameSite: 'Lax', maxAge: 60 })

const takeErrors = (c: Context, path: string): Errors => {
  const value = getCookie(c, 'errors')
  if (!value) return {}
  deleteCookie(c, 'errors', { path })
  return JSON.parse(value)
}

let renderCount = 0
const studentProps = (c: Context, errors: Errors) => ({
  token: c.req.param('token')!,
  renderCount: ++renderCount,
  errors: always(errors),
})

app.get('/s/:token', (c) =>
  c.render('Student', studentProps(c, takeErrors(c, `/s/${c.req.param('token')}`)))
)

app.post('/s/:token/responses', async (c) => {
  const { name, first } = await c.req.json<{ name: string; first: string }>()
  const back = `/s/${c.req.param('token')}`
  const errors: Errors = {}
  if (!name) errors.name = '受講生名を入力してください'
  if (!first) errors.first = '第1希望を選択してください'
  if (Object.keys(errors).length > 0) {
    if (isRedirect(c)) {
      flashErrors(c, back, errors)
      return c.redirect(back)
    }
    return c.render('Student', studentProps(c, errors), urlOption(c, back))
  }
  return c.redirect(`${back}/responses/1`)
})

app.get('/s/:token/responses/:id', (c) => c.render('Done', { token: c.req.param('token') }))

const mentorProps = (c: Context, mentor: string, errors: Errors) => ({
  token: c.req.param('token')!,
  mentor,
  renderCount: ++renderCount,
  errors: always(errors),
})

app.get('/m/:token', (c) => {
  const token = c.req.param('token')
  const errors = takeErrors(c, `/m/${token}`)
  if (getCookie(c, 'mentor') !== token) return c.render('Passphrase', { token, errors: always(errors) })
  return c.render('Mentor', mentorProps(c, c.req.query('mentor') ?? '', errors))
})

app.post('/m/:token/passphrase', async (c) => {
  const { passphrase } = await c.req.json<{ passphrase: string }>()
  const token = c.req.param('token')
  const back = `/m/${token}`
  if (passphrase !== 'ok') {
    const errors = { passphrase: '合言葉が違います' }
    if (isRedirect(c)) {
      flashErrors(c, back, errors)
      return c.redirect(back)
    }
    return c.render('Passphrase', { token, errors: always(errors) }, urlOption(c, back))
  }
  setCookie(c, 'mentor', token, { path: back, httpOnly: true, sameSite: 'Lax' })
  return c.redirect(back)
})

app.put('/m/:token/availabilities', async (c) => {
  const { mentor, slots } = await c.req.json<{ mentor: string; slots: string }>()
  const path = `/m/${c.req.param('token')}`
  const back = `${path}?mentor=${encodeURIComponent(mentor)}`
  if (!slots) {
    const errors = { slots: '空き枠を選択してください' }
    if (isRedirect(c)) {
      flashErrors(c, path, errors)
      return c.redirect(back)
    }
    return c.render('Mentor', mentorProps(c, mentor, errors), urlOption(c, back))
  }
  return c.redirect(back)
})

app.get('/other', (c) => c.render('Other'))

export default app
