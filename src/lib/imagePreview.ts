import { createContext, useContext } from 'react'

/**
 * Session-only image previews: lets you try an image file in an empty
 * image slot (and on the map) without editing JSON. Nothing is uploaded
 * or saved; reloading the page clears every preview.
 */
export interface ImagePreviewStore {
  previews: ReadonlyMap<string, string>
  setPreview: (slotKey: string, file: File | null) => void
  enabled: boolean
}

export const ImagePreviewContext = createContext<ImagePreviewStore>({
  previews: new Map(),
  setPreview: () => {},
  enabled: false,
})

/** Returns the session preview for a slot if one was chosen, otherwise `src`. */
export function usePreviewSrc(slotKey: string | undefined, src: string | undefined): string | undefined {
  const { previews } = useContext(ImagePreviewContext)
  return (slotKey && previews.get(slotKey)) || src || undefined
}

export function useImagePreviewStore(): ImagePreviewStore {
  return useContext(ImagePreviewContext)
}

/** Slot key for a celestial body's map artwork. */
export const mapArtSlot = (bodyId: string) => `${bodyId}:map`
