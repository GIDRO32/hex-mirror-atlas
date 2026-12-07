import { useRef, type CSSProperties } from 'react'
import { useImageMeta, type ImageMeta } from '../lib/images'
import { useImagePreviewStore, usePreviewSrc } from '../lib/imagePreview'
import { assetUrl } from '../lib/images'
import './ImageSlot.css'

export interface ImageSlotProps {
  /** Identifies the slot for session previews (e.g. "planet-a:map"). */
  slotKey: string
  src?: string
  alt?: string
  caption?: string
  credit?: string
  /** Shown inside the empty slot, e.g. "Planet artwork". */
  placeholderLabel?: string
  /** Shape of the empty slot before an image exists. */
  placeholderRatio?: number
  className?: string
}

/**
 * A flexible image container. With no image it shows an empty slot; once an
 * image is set, the frame takes the image's own aspect ratio, so portrait,
 * square, landscape and panoramic artwork all display uncropped.
 */
export function ImageSlot({
  slotKey,
  src,
  alt = '',
  caption,
  credit,
  placeholderLabel = 'Image',
  placeholderRatio = 16 / 9,
  className = '',
}: ImageSlotProps) {
  const { enabled, previews } = useImagePreviewStore()
  const resolved = usePreviewSrc(slotKey, src)
  const meta = useImageMeta(resolved)
  const isPreview = previews.has(slotKey)

  if (!resolved || meta.status === 'error') {
    if (!enabled) return null
    return (
      <EmptySlot
        slotKey={slotKey}
        label={placeholderLabel}
        ratio={placeholderRatio}
        missingPath={meta.status === 'error' ? resolved : undefined}
        className={className}
      />
    )
  }

  return (
    <figure
      className={`img-slot img-slot--${meta.status} ${className}`}
      style={slotStyle(meta.status === 'loaded' ? meta.ratio : placeholderRatio, ratioCss(meta, placeholderRatio))}
      data-aspect-ratio={meta.status === 'loaded' ? meta.ratio.toFixed(3) : undefined}
    >
      {meta.status === 'loaded' && (
        <img className="img-slot__img" src={assetUrl(resolved)} alt={alt} decoding="async" />
      )}
      {isPreview && <PreviewTag slotKey={slotKey} />}
      {(caption || credit) && meta.status === 'loaded' && (
        <figcaption className="img-slot__caption">
          {caption}
          {credit && <span className="img-slot__credit"> — {credit}</span>}
        </figcaption>
      )}
    </figure>
  )
}

/** `--ratio` lets containers cap height without cropping: max-width = max-height × ratio. */
function slotStyle(ratio: number, aspectRatio: string): CSSProperties {
  return { aspectRatio, ['--ratio' as string]: ratio } as CSSProperties
}

function ratioCss(meta: ImageMeta, fallback: number): string {
  return meta.status === 'loaded' ? `${meta.width} / ${meta.height}` : String(fallback)
}

function EmptySlot({
  slotKey,
  label,
  ratio,
  missingPath,
  className,
}: {
  slotKey: string
  label: string
  ratio: number
  missingPath?: string
  className: string
}) {
  return (
    <figure
      className={`img-slot img-slot--empty ${missingPath ? 'img-slot--missing' : ''} ${className}`}
      style={slotStyle(ratio, String(ratio))}
    >
      <div className="img-slot__empty">
        <span className="img-slot__kicker">{missingPath ? 'Image not found' : 'Image slot'}</span>
        <span className="img-slot__label">{label}</span>
        <span className="img-slot__hint">
          {missingPath ? <code>{missingPath}</code> : 'Any aspect ratio — the layout adapts'}
        </span>
        <PreviewPicker slotKey={slotKey} />
      </div>
    </figure>
  )
}

/** Lets you test a local image file in this slot. Nothing is uploaded or saved. */
function PreviewPicker({ slotKey }: { slotKey: string }) {
  const { setPreview } = useImagePreviewStore()
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className="img-slot__try" onClick={() => input.current?.click()}>
        Try an image…
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) setPreview(slotKey, file)
          e.target.value = ''
        }}
      />
    </>
  )
}

function PreviewTag({ slotKey }: { slotKey: string }) {
  const { setPreview } = useImagePreviewStore()
  return (
    <div className="img-slot__preview-tag">
      <span>Preview only · not saved</span>
      <button type="button" onClick={() => setPreview(slotKey, null)}>
        Remove
      </button>
    </div>
  )
}
