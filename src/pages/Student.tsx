import { Student } from "#/components/screens/student/index";
import type { PageProps } from "#/pages.gen";

export default function Page({ title }: PageProps<"Student">) {
  return <Student title={title} />;
}
