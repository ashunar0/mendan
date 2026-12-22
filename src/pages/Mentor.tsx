import { router, useForm } from "@inertiajs/react";
import { useState } from "react";
import type { Failure } from "#/components/screens/mentor/availabilityEditor";
import { Mentor } from "#/components/screens/mentor/index";
import type { PageProps } from "#/pages.gen";

type Props = PageProps<"Mentor">;

export default function Page(props: Props) {
  const { title, mentorToken, studentToken, mentorNames, mentorName, availabilities } = props;
  const url = `/m/${mentorToken}`;
  // キーを渡して履歴に残し、ブラウザの「戻る」で離れても、「進む」で変更が元に戻るようにする
  const form = useForm<{ draft: Props["availabilities"] | null }>(`availabilities:${mentorName}`, {
    draft: null,
  });
  const [failure, setFailure] = useState<Failure | null>(null);

  // false を返して、Inertia がエラーの内容を重ねて表示するのを止める
  const failureHandlers = {
    onStart: () => setFailure(null),
    onHttpException: ({ status }: { status: number }) => {
      setFailure(status === 403 ? "expired" : "other");
      return false;
    },
    onNetworkError: () => {
      setFailure("other");
      return false;
    },
  };

  const save = () => {
    const sent = form.data.draft;
    form.transform(({ draft }) => ({ mentorName, availabilities: draft }) as never);
    form.put(`${url}/availabilities`, {
      ...failureHandlers,
      preserveScroll: true,
      // 保存の途中で変更された分は、保存していない変更として残す
      onSuccess: () => form.setData((data) => (data.draft === sent ? { draft: null } : data)),
    });
  };

  return (
    <Mentor
      title={title}
      studentUrl={`${location.origin}/s/${studentToken}`}
      mentorNames={mentorNames}
      mentorName={mentorName}
      saved={availabilities}
      draft={form.data.draft}
      errors={form.errors}
      failure={failure}
      submitting={form.processing}
      succeeded={form.wasSuccessful}
      passphraseUrl={url}
      onChange={(draft) => form.setData({ draft })}
      onSave={save}
      // 履歴を増やさない。前のメンター名の画面に「戻る」と、古い空き枠をもとに編集することになるため
      onSelectMentor={(name) =>
        router.get(
          url,
          { mentor: name },
          { ...failureHandlers, preserveScroll: true, replace: true },
        )
      }
    />
  );
}
