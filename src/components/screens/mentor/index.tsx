import { Heading } from "#/components/ui/heading";
import { StudentLink } from "./studentLink";

type Props = { title: string; studentUrl: string };

export function Mentor({ title, studentUrl }: Props) {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-4">
      <Heading as="h1" className="wrap-anywhere">
        {title}
      </Heading>
      <StudentLink url={studentUrl} />
    </main>
  );
}
