import { Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { FIELD } from '@/components/marketing/styles'
import { cn } from '@/lib/utils'

interface SearchFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
}

/** Search box in a page header, with its own clear button (the browser's is hidden). */
export function SearchField({ label, value, onChange }: SearchFieldProps) {
  return (
    <div className="relative max-w-[28rem]">
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={label}
        className={cn(FIELD, 'border-border pl-11 pr-11 [&::-webkit-search-cancel-button]:appearance-none')}
      />
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 size-11 -translate-y-1/2 rounded-full text-ink-muted"
        >
          <X size={16} aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  )
}
