import { useForm } from "@inertiajs/react";
import { useRef, useState } from "react";
import { Student } from "#/components/screens/student/index";
import { type SubmitResponseInput, togglePreference } from "#/domains/schedule/rules";
import type { PageProps } from "#/pages.gen";

export default function Page({ title, studentToken, candidates }: PageProps<"Student">) {
  const form = useForm<SubmitResponseInput>({ studentName: "", preferences: [] });
  const [limitReached, setLimitReached] = useState(false);
  const [failed, setFailed] = useState(false);
  // form.processing は次の描画まで変わらないので、続けて押されたときの二重送信はここで防ぐ
  const sending = useRef(false);

  const toggle = (startsAt: number) => {
    const preferences = togglePreference(form.data.preferences, startsAt);
    setLimitReached(preferences === null);
    if (!preferences) return;
    form.setData("preferences", preferences);
    form.clearErrors("preferences");
  };

  // false を返して、Inertia がエラーの内容を重ねて表示するのを止める
  const fail = () => {
    setFailed(true);
    return false;
  };

  const submit = () => {
    if (sending.current) return;
    sending.current = true;
    setLimitReached(false);
    setFailed(false);
    form.post(`/s/${studentToken}/responses`, {
      // 入力エラーのときは、送信ボタンの近くに表示したエラーが見えるように、位置を変えない
      preserveScroll: "errors",
      onHttpException: fail,
      onNetworkError: fail,
      onFinish: () => {
        sending.current = false;
      },
    });
  };

  return (
    <Student
      title={title}
      candidates={candidates}
      values={form.data}
      errors={form.errors}
      limitReached={limitReached}
      failed={failed}
      submitting={form.processing}
      onStudentNameChange={(studentName) => form.setData("studentName", studentName)}
      onToggle={toggle}
      onSubmit={submit}
    />
  );
}
