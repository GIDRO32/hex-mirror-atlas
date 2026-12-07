import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ImagePreviewContext } from '../lib/imagePreview'

export function ImagePreviewProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [previews, setPreviews] = useState<Map<string, string>>(() => new Map())

  const setPreview = useCallback((slotKey: string, file: File | null) => {
    setPreviews((current) => {
      const next = new Map(current)
      const old = next.get(slotKey)
      if (old) URL.revokeObjectURL(old)
      if (file) next.set(slotKey, URL.createObjectURL(file))
      else next.delete(slotKey)
      return next
    })
  }, [])

  const value = useMemo(() => ({ previews, setPreview, enabled }), [previews, setPreview, enabled])
  return <ImagePreviewContext.Provider value={value}>{children}</ImagePreviewContext.Provider>
}
