import { Heading } from "#/components/ui/heading";
import { AvailabilityEditor, type AvailabilityEditorProps } from "./availabilityEditor";
import { StudentLink } from "./studentLink";

type Props = { title: string; studentUrl: string } & AvailabilityEditorProps;

export function Mentor({ title, studentUrl, ...editor }: Props) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4">
      <Heading as="h1" className="wrap-anywhere">
        {title}
      </Heading>
      <div className="max-w-md">
        <StudentLink url={studentUrl} />
      </div>
      <AvailabilityEditor {...editor} />
    </main>
  );
}
