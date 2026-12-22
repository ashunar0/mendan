import { useForm } from "@inertiajs/react";
import {
  NewSchedule,
  type NewScheduleValues,
} from "#/components/screens/newSchedule/index";

export default function Page() {
  const form = useForm<NewScheduleValues>({ title: "", intervalMinutes: null, passphrase: "" });
  return (
    <NewSchedule
      values={form.data}
      errors={form.errors}
      submitting={form.processing}
      onChange={(values) => form.setData(values)}
      onSubmit={() => form.post("/schedules")}
    />
  );
}
