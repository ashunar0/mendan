import { useForm } from "@inertiajs/react";
import { Passphrase } from "#/components/screens/passphrase/index";
import type { PageProps } from "#/pages.gen";

export default function Page({ mentorToken }: PageProps<"Passphrase">) {
  const form = useForm({ passphrase: "" });
  return (
    <Passphrase
      passphrase={form.data.passphrase}
      error={form.errors.passphrase}
      submitting={form.processing}
      onChange={(passphrase) => form.setData({ passphrase })}
      onSubmit={() => form.post(`/m/${mentorToken}/passphrase`)}
    />
  );
}
