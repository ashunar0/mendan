import { Heading } from "#/components/ui/heading";
import { Tabs } from "#/components/ui/tabs";
import { AvailabilityEditor, type AvailabilityEditorProps } from "./availabilityEditor";
import { ResponseList, type ResponseListProps } from "./responseList";
import { StudentLink } from "./studentLink";

export type MentorTab = "availabilities" | "responses";

type Props = {
  title: string;
  studentUrl: string;
  tab: MentorTab;
  onTabChange: (tab: MentorTab) => void;
} & ResponseListProps &
  AvailabilityEditorProps;

export function Mentor({ title, studentUrl, tab, onTabChange, responses, ...editor }: Props) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4">
      <Heading as="h1" className="wrap-anywhere">
        {title}
      </Heading>
      <div className="max-w-md">
        <StudentLink url={studentUrl} />
      </div>
      <Tabs.Root
        value={tab}
        onValueChange={({ value }) => onTabChange(value as MentorTab)}
        className="flex flex-col items-start gap-4"
      >
        <Tabs.List aria-label="表示の切り替え">
          <Tabs.Indicator />
          <Tabs.Trigger value="availabilities">空き枠</Tabs.Trigger>
          <Tabs.Trigger value="responses">回答</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="availabilities" className="w-full">
          <AvailabilityEditor {...editor} />
        </Tabs.Content>
        <Tabs.Content value="responses" className="w-full">
          <ResponseList responses={responses} />
        </Tabs.Content>
      </Tabs.Root>
    </main>
  );
}
