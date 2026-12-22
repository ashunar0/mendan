import { Link, router, useForm } from '@inertiajs/react'

type Props = { token: string; renderCount: number; errors?: Record<string, string> }

export default function Student({ token, renderCount, errors }: Props) {
  // ?remember を付けて開いたときは、入力値を履歴に保存する
  const remember = new URLSearchParams(location.search).has('remember')
  const initial = { name: '', first: '' }
  const form = remember ? useForm(`Student:${token}`, initial) : useForm(initial)
  const post = (options = {}) => form.post(`/s/${token}/responses`, options)
  return (
    <main>
      <h1>受講生の画面</h1>
      <input aria-label="受講生名" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />
      <input aria-label="第1希望" value={form.data.first} onChange={(e) => form.setData('first', e.target.value)} />
      <button onClick={() => post()}>送信</button>
      <button onClick={() => post({ only: ['renderCount'] })}>一部だけ受け取る送信</button>
      <button onClick={() => router.reload({ only: ['renderCount'] })}>一部だけ再取得</button>
      <button onClick={() => post({ only: ['renderCount', 'errors'] })}>errors も受け取る送信</button>
      <button onClick={() => router.reload({ only: ['renderCount', 'errors'] })}>errors も再取得</button>
      <Link href="/other">別の画面</Link>
      <pre id="state">{JSON.stringify({ renderCount, props: errors ?? null, form: form.errors })}</pre>
    </main>
  )
}
