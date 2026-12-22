import { Heading } from "#/components/ui/heading";

type Props = { title: string };

/** 仮の画面。週のカレンダーと送信のフォームは、カレンダーができてから追加する */
export function Student({ title }: Props) {
  return (
    <main className="mx-auto max-w-md p-4">
      <Heading as="h1" className="wrap-anywhere">
        {title}
      </Heading>
    </main>
  );
}
