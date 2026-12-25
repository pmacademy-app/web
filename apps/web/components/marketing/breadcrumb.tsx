import Link from 'next/link'

const CRUMB =
  'inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'

/** Trail above a page title. The last item, without href, is the current page. */
export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[0.9375rem] text-ink-muted">
      <ol className="flex flex-wrap items-center gap-x-2.5">
        {items.map((item, i) => (
          <li key={item.label} className="flex min-h-11 items-center gap-2.5">
            {i > 0 && <span aria-hidden="true">/</span>}
            {item.href ? (
              <Link href={item.href} className={CRUMB}>
                {item.label}
              </Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
