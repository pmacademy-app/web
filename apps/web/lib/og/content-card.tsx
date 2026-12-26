import path from 'path'
import { readFile } from 'fs/promises'
import { ImageResponse } from 'next/og'
import { OG, ProdilyLogoMark } from '@/lib/og/brand'

/** Share card for a public lesson or blog post: its title on a white sheet over the site's sky. */
export async function contentCard({ label, title, footer }: { label: string; title: string; footer: string }) {
  const sky = await readFile(path.join(process.cwd(), 'public', 'brand', 'og-sky.jpg'), 'base64')
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', padding: '56px 56px 0', position: 'relative' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a page */}
        <img
          src={`data:image/jpeg;base64,${sky}`}
          alt=""
          width={1200}
          height={630}
          style={{ position: 'absolute', top: 0, left: 0 }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '100%',
            padding: '48px 56px',
            borderRadius: '28px 28px 0 0',
            backgroundColor: OG.surface,
            color: OG.foreground,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '32px' }}>
            <ProdilyLogoMark size={38} />
            Prodily
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', fontSize: '28px', color: OG.primary }}>{label}</div>
            <div
              style={{
                display: 'flex',
                fontSize: title.length > 60 ? '54px' : '70px',
                lineHeight: 1.12,
                letterSpacing: '-0.035em',
              }}
            >
              {title.length > 120 ? `${title.slice(0, 117)}...` : title}
            </div>
          </div>
          <div style={{ display: 'flex', paddingTop: '26px', borderTop: `1px solid ${OG.border}`, fontSize: '26px', color: OG.muted }}>
            {footer}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } },
  )
}
