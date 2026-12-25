import Link from 'next/link'

const CRUMB =
  'relative rounded-sm after:absolute after:inset-x-0 after:-inset-y-2.5 underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

/** Trail above a page title. The last item, without href, is the current page. */
export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[0.9375rem] text-ink-muted">
      <ol className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-2.5">
            {item.href ? (
              <Link href={item.href} className={CRUMB}>
                {item.label}
              </Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
            {i < items.length - 1 && <span aria-hidden="true">/</span>}
          </li>
        ))}
      </ol>
    </nav>
  )
}
