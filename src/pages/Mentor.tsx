import { router, useForm, usePage } from "@inertiajs/react";
import { useEffect, useState } from "react";
import type { Failure } from "#/components/screens/mentor/availabilityEditor";
import { Mentor, type MentorTab } from "#/components/screens/mentor/index";
import type { PageProps } from "#/pages.gen";

type Props = PageProps<"Mentor">;

/** 開いているタブは URL の ?tab= に残す。「空き枠」のタブでは付けない */
const tabOf = (url: string): MentorTab =>
  new URL(url, location.origin).searchParams.get("tab") === "responses"
    ? "responses"
    : "availabilities";

const withTab = (url: string, tab: MentorTab): string => {
  const { pathname, searchParams, hash } = new URL(url, location.origin);
  if (tab === "responses") searchParams.set("tab", tab);
  else searchParams.delete("tab");
  return `${pathname}${searchParams.size > 0 ? `?${searchParams}` : ""}${hash}`;
};

export default function Page(props: Props) {
  const { title, mentorToken, studentToken, mentorNames, mentorName, availabilities, responses } =
    props;
  const url = `/m/${mentorToken}`;
  // キーを渡して履歴に残し、ブラウザの「戻る」で離れても、「進む」で変更が元に戻るようにする
  const form = useForm<{ draft: Props["availabilities"] | null }>(`availabilities:${mentorName}`, {
    draft: null,
  });
  const [failure, setFailure] = useState<Failure | null>(null);
  const { url: pageUrl } = usePage();
  const [tab, setTab] = useState(() => tabOf(pageUrl));

  // サーバーと通信せずに URL だけを変え、保存していない変更を残す。
  // 保存の途中でタブを切り替えると、保存後の URL には ?tab= がないので、そのときも付け直す
  useEffect(() => {
    if (tabOf(pageUrl) === tab) return;
    router.replace({ url: withTab(pageUrl, tab), preserveState: true, preserveScroll: true });
  }, [pageUrl, tab]);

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
      tab={tab}
      onTabChange={setTab}
      responses={responses}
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
