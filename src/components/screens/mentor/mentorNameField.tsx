import { useState } from "react";
import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";

type Props = {
  mentorNames: string[];
  /** 選択中のメンター名。未選択なら null */
  mentorName: string | null;
  error: string | undefined;
  onSelect: (mentorName: string) => void;
};

/** メンター名と重ならないよう、選択肢の値には接頭辞を付ける */
const valueOf = (name: string) => `name:${name}`;
const NEW = "new";

export function MentorNameField({ mentorNames, mentorName, error, onSelect }: Props) {
  // 空き枠を保存する前のメンター名は、一覧にない
  const names =
    mentorName === null || mentorNames.includes(mentorName)
      ? mentorNames
      : [...mentorNames, mentorName];
  const [entering, setEntering] = useState(names.length === 0);
  const [newName, setNewName] = useState("");

  return (
    <div className="flex max-w-md flex-col gap-4">
      {names.length > 0 && (
        <Field.Root invalid={Boolean(error)}>
          <Field.Label>メンター名</Field.Label>
          <Field.Select
            value={entering ? NEW : mentorName === null ? "" : valueOf(mentorName)}
            onChange={({ target: { value } }) => {
              setEntering(value === NEW);
              if (value !== NEW) onSelect(value.slice(valueOf("").length));
            }}
          >
            <option value="" disabled>
              選択してください
            </option>
            {names.map((name) => (
              <option key={name} value={valueOf(name)}>
                {name}
              </option>
            ))}
            <option value={NEW}>新規メンター名を入力</option>
          </Field.Select>
          <Field.ErrorText>{error}</Field.ErrorText>
        </Field.Root>
      )}
      {entering && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (newName.trim()) onSelect(newName.trim());
          }}
        >
          <Field.Root>
            <Field.Label>新規メンター名</Field.Label>
            <div className="flex gap-2">
              <Field.Input
                autoComplete="off"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
              />
              <Button type="submit" className="shrink-0" disabled={!newName.trim()}>
                決定
              </Button>
            </div>
          </Field.Root>
        </form>
      )}
    </div>
  );
}
