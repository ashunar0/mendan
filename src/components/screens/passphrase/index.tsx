import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";
import { Heading } from "#/components/ui/heading";

type Props = {
  passphrase: string;
  error: string | undefined;
  submitting: boolean;
  onChange: (passphrase: string) => void;
  onSubmit: () => void;
};

export function Passphrase({ passphrase, error, submitting, onChange, onSubmit }: Props) {
  return (
    <main className="mx-auto max-w-md p-4">
      <Heading as="h1">合言葉の入力</Heading>
      <form
        className="mt-6 flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Field.Root invalid={Boolean(error)}>
          <Field.Label>合言葉</Field.Label>
          <Field.Input
            autoComplete="off"
            value={passphrase}
            onChange={(event) => onChange(event.target.value)}
          />
          <Field.ErrorText>{error}</Field.ErrorText>
        </Field.Root>
        <Button type="submit" loading={submitting}>
          送信
        </Button>
      </form>
    </main>
  );
}
