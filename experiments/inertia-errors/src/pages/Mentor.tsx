import { useForm } from '@inertiajs/react'

type Props = { token: string; mentor: string; renderCount: number; errors?: Record<string, string> }

export default function Mentor({ token, mentor, renderCount, errors }: Props) {
  const form = useForm({ slots: '', memo: '' })
  const save = () => {
    form.transform((data) => ({ ...data, mentor }))
    form.put(`/m/${token}/availabilities`)
  }
  return (
    <main>
      <h1>メンターの画面</h1>
      <input aria-label="空き枠" value={form.data.slots} onChange={(e) => form.setData('slots', e.target.value)} />
      <input aria-label="メモ" value={form.data.memo} onChange={(e) => form.setData('memo', e.target.value)} />
      <button onClick={save}>保存</button>
      <pre id="state">{JSON.stringify({ mentor, renderCount, props: errors ?? null, form: form.errors })}</pre>
    </main>
  )
}
