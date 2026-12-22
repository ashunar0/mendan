import { useForm } from '@inertiajs/react'

type Props = { token: string; errors?: Record<string, string> }

export default function Passphrase({ token, errors }: Props) {
  const form = useForm({ passphrase: '' })
  return (
    <main>
      <h1>合言葉の入力</h1>
      <input aria-label="合言葉" value={form.data.passphrase} onChange={(e) => form.setData('passphrase', e.target.value)} />
      <button onClick={() => form.post(`/m/${token}/passphrase`)}>送信</button>
      <pre id="state">{JSON.stringify({ props: errors ?? null, form: form.errors })}</pre>
    </main>
  )
}
