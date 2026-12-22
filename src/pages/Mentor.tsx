import { Mentor } from "#/components/screens/mentor/index";
import type { PageProps } from "#/pages.gen";

export default function Page({ title, studentToken }: PageProps<"Mentor">) {
  return <Mentor title={title} studentUrl={`${location.origin}/s/${studentToken}`} />;
}
