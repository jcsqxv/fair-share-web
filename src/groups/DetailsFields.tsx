import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Details } from './details'

type DetailsFieldsProps = {
  details: Details
  problems: Partial<Record<keyof Details, string>>
  onChange: (details: Details) => void
}

/** What a group is called and what it's for. */
export function DetailsFields({
  details,
  problems,
  onChange,
}: DetailsFieldsProps) {
  return (
    <>
      <Field label="Group name" error={problems.name}>
        {(control) => (
          <Input
            {...control}
            value={details.name}
            onChange={(event) =>
              onChange({ ...details, name: event.target.value })
            }
            autoComplete="off"
          />
        )}
      </Field>
      <Field label="Description" optional error={problems.description}>
        {(control) => (
          <Textarea
            {...control}
            value={details.description}
            onChange={(event) =>
              onChange({ ...details, description: event.target.value })
            }
          />
        )}
      </Field>
    </>
  )
}
