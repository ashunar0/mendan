import { Heading } from "#/components/ui/heading";

export function Mentor({ title }: { title: string }) {
  return (
    <main className="mx-auto max-w-md p-4">
      <Heading as="h1">{title}</Heading>
    </main>
  );
}
