import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";
import { Heading } from "#/components/ui/heading";
import { RadioGroup } from "#/components/ui/radio-group";
import type { CreateScheduleInput, IntervalMinutes } from "#/domains/schedule/rules";

/** 間隔は、選択するまで null */
export type NewScheduleValues = Omit<CreateScheduleInput, "intervalMinutes"> & {
  intervalMinutes: IntervalMinutes | null;
};

type Props = {
  values: NewScheduleValues;
  errors: Partial<Record<keyof NewScheduleValues, string>>;
  submitting: boolean;
  onChange: (values: NewScheduleValues) => void;
  onSubmit: () => void;
};

export function NewSchedule({ values, errors, submitting, onChange, onSubmit }: Props) {
  return (
    <main className="mx-auto max-w-md p-4">
      <Heading as="h1">日程調整の作成</Heading>
      <form
        className="mt-6 flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Field.Root invalid={Boolean(errors.title)}>
          <Field.Label>タイトル</Field.Label>
          <Field.Input
            value={values.title}
            onChange={(event) => onChange({ ...values, title: event.target.value })}
          />
          <Field.ErrorText>{errors.title}</Field.ErrorText>
        </Field.Root>
        <Field.Root invalid={Boolean(errors.intervalMinutes)}>
          <RadioGroup.Root
            value={values.intervalMinutes === null ? null : String(values.intervalMinutes)}
            onChange={(event) =>
              onChange({ ...values, intervalMinutes: event.target.value === "30" ? 30 : 60 })
            }
          >
            <RadioGroup.Label>間隔</RadioGroup.Label>
            <RadioGroup.Item value="30">
              <RadioGroup.ItemControl />
              <RadioGroup.ItemText>30分</RadioGroup.ItemText>
            </RadioGroup.Item>
            <RadioGroup.Item value="60">
              <RadioGroup.ItemControl />
              <RadioGroup.ItemText>1時間</RadioGroup.ItemText>
            </RadioGroup.Item>
          </RadioGroup.Root>
          <Field.ErrorText>{errors.intervalMinutes}</Field.ErrorText>
        </Field.Root>
        <Field.Root invalid={Boolean(errors.passphrase)}>
          <Field.Label>合言葉</Field.Label>
          <Field.Input
            autoComplete="off"
            value={values.passphrase}
            onChange={(event) => onChange({ ...values, passphrase: event.target.value })}
          />
          <Field.HelperText>8文字以上</Field.HelperText>
          <Field.ErrorText>{errors.passphrase}</Field.ErrorText>
        </Field.Root>
        <Button type="submit" loading={submitting}>
          作成
        </Button>
      </form>
    </main>
  );
}
