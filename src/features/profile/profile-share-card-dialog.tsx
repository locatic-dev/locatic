import { useTheme } from 'next-themes'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { SocialIcon } from '@/components/ui/social-icon'
import { ProfileFlexCard } from '@/features/profile/profile-flex-card'
import { Check, Copy, Download, Share2 } from '@/lib/icons'
import {
  DEFAULT_PROFILE_CARD_OPTIONS,
  buildProfileCardMarkdown,
  buildProfileShareUrl,
  normalizeCardTheme,
  renderProfileCardSvg,
  type ProfileCardData,
  type ProfileCardFormat,
  type ProfileCardOptions,
} from '@/lib/profile-card'
import { THEMES, type ThemeId } from '@/lib/theme'
import { cn } from '@/lib/utils'

interface ProfileShareCardDialogProps {
  avatarUrl: string | null
  data: ProfileCardData
  buttonVariant?: 'primary' | 'secondary' | 'ghost'
  buttonSize?: 'sm' | 'meta' | 'md' | 'touch'
  buttonLabel?: string
}

type SectionToggle = 'showCity' | 'showLinks' | 'showRepos' | 'showHeatmap'

const toggleClassName = (pressed: boolean) =>
  cn(
    'inline-flex min-h-8 items-center gap-1.5 rounded-control border px-2.5 font-mono text-meta transition-colors pointer-coarse:min-h-11',
    pressed
      ? 'border-brand text-text'
      : 'border-line bg-canvas text-text-muted hover:bg-state-hover hover:text-text',
  )

async function copyText(value: string) {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    throw new Error('Clipboard is not available in this browser')
  }
  await navigator.clipboard.writeText(value)
}

async function renderCardPng(
  svgMarkup: string,
  format: ProfileCardFormat,
): Promise<Blob> {
  const width = format === 'square' ? 900 : 1200
  const height = format === 'square' ? 900 : 630
  const svgBlob = new Blob([svgMarkup], {
    type: 'image/svg+xml;charset=utf-8',
  })
  const objectUrl = URL.createObjectURL(svgBlob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Could not render card image'))
      img.src = objectUrl
    })

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas context unavailable')
    }
    ctx.drawImage(image, 0, 0, width, height)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not encode PNG'))
      }, 'image/png')
    })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  try {
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  } finally {
    URL.revokeObjectURL(url)
  }
}

function canShareFiles() {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  )
}

export function ProfileShareCardDialog({
  avatarUrl,
  data,
  buttonVariant = 'secondary',
  buttonSize = 'touch',
  buttonLabel = 'builder card',
}: ProfileShareCardDialogProps) {
  const { theme: activeAppTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [selectedTheme, setSelectedTheme] = useState<ThemeId | null>(null)
  const [format, setFormat] = useState<ProfileCardFormat>(
    DEFAULT_PROFILE_CARD_OPTIONS.format,
  )
  const [sections, setSections] = useState<Record<SectionToggle, boolean>>({
    showCity: DEFAULT_PROFILE_CARD_OPTIONS.showCity,
    showLinks: DEFAULT_PROFILE_CARD_OPTIONS.showLinks,
    showRepos: DEFAULT_PROFILE_CARD_OPTIONS.showRepos,
    showHeatmap: DEFAULT_PROFILE_CARD_OPTIONS.showHeatmap,
  })
  const [copiedKey, setCopiedKey] = useState<'link' | 'md' | null>(null)
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)

  const resolvedTheme = selectedTheme ?? normalizeCardTheme(activeAppTheme)

  const options: ProfileCardOptions = useMemo(
    () => ({ theme: resolvedTheme, format, ...sections }),
    [format, resolvedTheme, sections],
  )

  const profileUrl = buildProfileShareUrl(data.githubUsername)
  const shareText = `${data.displayName} on Locatic: what I'm building and shipping`
  const pngFilename = `locatic-${data.githubUsername}-card.png`

  const availableToggles = (
    [
      {
        key: 'showCity',
        label: 'city',
        available: Boolean(data.locationLabel),
      },
      { key: 'showLinks', label: 'links', available: data.links.length > 0 },
      {
        key: 'showRepos',
        label: 'repos',
        available: data.pinnedProjects.length > 0,
      },
      {
        key: 'showHeatmap',
        label: 'heatmap',
        available: data.contributions !== null,
      },
    ] as const
  ).filter((toggle) => toggle.available)

  const handleCopy = async (kind: 'link' | 'md') => {
    const text =
      kind === 'link' ? profileUrl : buildProfileCardMarkdown(data, options)
    try {
      await copyText(text)
      setCopiedKey(kind)
      toast.success(
        kind === 'link'
          ? 'profile link copied'
          : 'README markdown snippet copied',
      )
      window.setTimeout(() => {
        setCopiedKey((current) => (current === kind ? null : current))
      }, 1600)
    } catch {
      toast.error("couldn't copy to clipboard")
    }
  }

  const handleDownloadPng = async () => {
    if (busy) return
    setBusy('download')
    try {
      const png = await renderCardPng(
        renderProfileCardSvg(data, options),
        options.format,
      )
      downloadBlob(png, pngFilename)
      toast.success('downloaded builder card')
    } catch {
      toast.error("couldn't download card image")
    } finally {
      setBusy(null)
    }
  }

  // Native share sheet with the card image attached (mobile, Safari, Edge);
  // falls back to sharing the link when files are not shareable.
  const handleNativeShare = async () => {
    if (busy) return
    setBusy('share')
    try {
      const png = await renderCardPng(
        renderProfileCardSvg(data, options),
        options.format,
      )
      const file = new File([png], pngFilename, { type: 'image/png' })
      const payload: ShareData = navigator.canShare({ files: [file] })
        ? { files: [file], text: shareText, url: profileUrl }
        : { text: shareText, url: profileUrl }
      await navigator.share(payload)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.error("couldn't open the share sheet")
      }
    } finally {
      setBusy(null)
    }
  }

  const xShareHref = `https://x.com/intent/post?${new URLSearchParams({
    text: shareText,
    url: profileUrl,
  }).toString()}`
  const linkedinShareHref = `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams(
    { url: profileUrl },
  ).toString()}`

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} size={buttonSize}>
          <Share2 size={14} aria-hidden="true" />
          {buttonLabel}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>builder card</DialogTitle>
          <DialogDescription>
            your profile, links, and shipped work in one card. Post it, or drop
            it into your GitHub README.
          </DialogDescription>
        </DialogHeader>

        {/* Preview stage */}
        <div className="rounded-card border border-line bg-surface-chrome p-4">
          <ProfileFlexCard
            avatarUrl={avatarUrl}
            data={data}
            options={options}
          />
        </div>

        {/* Customize: theme, format, sections */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Card theme"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="mr-1 text-eyebrow text-text-muted">theme</span>
              {THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-theme={item.id}
                  aria-pressed={resolvedTheme === item.id}
                  onClick={() => setSelectedTheme(item.id)}
                  className={toggleClassName(resolvedTheme === item.id)}
                >
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-pill bg-brand"
                  />
                  {item.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Card format"
              className="inline-flex overflow-hidden rounded-control border border-line bg-canvas"
            >
              {(
                [
                  { id: 'wide', label: 'social 1200×630' },
                  { id: 'square', label: 'square 1:1' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={format === item.id}
                  onClick={() => setFormat(item.id)}
                  className={cn(
                    'min-h-8 border-r border-line px-3 font-mono text-meta transition-colors last:border-r-0 pointer-coarse:min-h-11',
                    format === item.id
                      ? 'bg-selected text-brand'
                      : 'text-text-muted hover:bg-state-hover hover:text-text',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {availableToggles.length > 0 && (
            <div
              role="group"
              aria-label="Card sections"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="mr-1 text-eyebrow text-text-muted">show</span>
              {availableToggles.map((toggle) => (
                <button
                  key={toggle.key}
                  type="button"
                  aria-pressed={sections[toggle.key]}
                  onClick={() =>
                    setSections((current) => ({
                      ...current,
                      [toggle.key]: !current[toggle.key],
                    }))
                  }
                  className={toggleClassName(sections[toggle.key])}
                >
                  {sections[toggle.key] && (
                    <Check size={11} aria-hidden="true" />
                  )}
                  {toggle.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Share */}
        <section
          aria-labelledby="builder-card-share-heading"
          className="flex flex-col gap-3 border-t border-line pt-4"
        >
          <h3
            id="builder-card-share-heading"
            className="m-0 text-eyebrow text-text-muted"
          >
            share
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="touch">
              <a href={xShareHref} target="_blank" rel="noopener noreferrer">
                <SocialIcon platform="x" size={13} />
                post on x
              </a>
            </Button>
            <Button asChild variant="secondary" size="touch">
              <a
                href={linkedinShareHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                <SocialIcon platform="linkedin" size={13} />
                share on linkedin
              </a>
            </Button>
            {canShareFiles() && (
              <Button
                variant="secondary"
                size="touch"
                disabled={busy !== null}
                onClick={() => void handleNativeShare()}
              >
                <Share2 size={13} aria-hidden="true" />
                {busy === 'share' ? 'preparing…' : 'more…'}
              </Button>
            )}
            <Button
              variant="secondary"
              size="touch"
              onClick={() => void handleCopy('link')}
            >
              {copiedKey === 'link' ? (
                <Check size={13} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              {copiedKey === 'link' ? 'copied' : 'copy link'}
            </Button>
            <Button
              variant="secondary"
              size="touch"
              onClick={() => void handleCopy('md')}
            >
              {copiedKey === 'md' ? (
                <Check size={13} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              {copiedKey === 'md' ? 'copied' : 'copy README md'}
            </Button>
            <Button
              variant="primary"
              size="touch"
              disabled={busy !== null}
              onClick={() => void handleDownloadPng()}
            >
              <Download size={13} aria-hidden="true" />
              {busy === 'download' ? 'rendering…' : 'download png'}
            </Button>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  )
}
