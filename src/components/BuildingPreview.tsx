import { useEffect, useRef } from 'react'

interface Props {
  image: ImageData | null
  /** Accessible description of what is shown. */
  label: string
  className?: string
}

/** Displays a rendered ImageData at native resolution, scaled by CSS. */
export function BuildingPreview({ image, label, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = ref.current
    if (!c || !image) return
    if (c.width !== image.width) c.width = image.width
    if (c.height !== image.height) c.height = image.height
    c.getContext('2d')?.putImageData(image, 0, 0)
  }, [image])

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      width={1280}
      height={960}
      className={`block h-auto w-full bg-stone-200 ${className}`}
    />
  )
}
