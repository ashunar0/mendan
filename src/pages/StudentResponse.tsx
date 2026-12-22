import { StudentResponse } from "#/components/screens/studentResponse/index";
import type { PageProps } from "#/pages.gen";

export default function Page({ preferences }: PageProps<"StudentResponse">) {
  return <StudentResponse preferences={preferences} />;
}
