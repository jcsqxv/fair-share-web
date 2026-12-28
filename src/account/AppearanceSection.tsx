import { appearances, chooseAppearance, useAppearance } from '@/app/appearance'

export function AppearanceSection() {
  const chosen = useAppearance()
  return (
    <fieldset>
      <legend className="sr-only">Appearance</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12.5rem),1fr))] gap-2.5">
        {appearances.map(({ value, label }) => (
          <label
            key={value}
            className="flex min-h-16 cursor-pointer items-center gap-3 border-3 px-4 py-3 text-md font-medium has-checked:border-ink"
          >
            <input
              type="radio"
              name="appearance"
              value={value}
              checked={value === chosen}
              onChange={() => chooseAppearance(value)}
              className="size-5.5 shrink-0 accent-ink"
            />
            {label}
          </label>
        ))}
      </div>
      <p className="mt-3 text-muted-foreground">
        Changes at once, on this device only.
      </p>
    </fieldset>
  )
}
