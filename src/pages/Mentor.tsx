import { Mentor } from "#/components/screens/mentor/index";
import type { PageProps } from "#/pages.gen";

export default function Page({ title }: PageProps<"Mentor">) {
  return <Mentor title={title} />;
}
