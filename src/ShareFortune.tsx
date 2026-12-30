import { useEffect, useRef, useState } from 'react'
import { fortune, fortuneUrl, monthLabel, months, namedTitle, nameLimit } from './game'

// Render a portrait keepsake independent of the screen size or browser controls.
async function renderFortune(order: number[], heading: string) {
  const count = order.indexOf(0) + 1
  const { title, text } = fortune(count)
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')!
  const bg = new Image()
  await new Promise<void>((resolve, reject) => {
    bg.onload = () => resolve()
    bg.onerror = reject
    bg.src = '/landscape.jpg'
  })
  ctx.drawImage(bg, 0, 0, 1080, 1350)
  ctx.fillStyle = '#3500068a'
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.strokeStyle = '#e4b761'
  ctx.lineWidth = 2
  ctx.strokeRect(32, 32, 1016, 1286)
  ctx.strokeRect(40, 40, 1000, 1270)
  const gold = '#ffdc83'
  const cream = '#fff1d7'
  ctx.textAlign = 'center'
  ctx.fillStyle = gold
  ctx.font = heading ? 'bold 50px Georgia' : '32px Georgia'
  ctx.fillText(`✦   ${heading || 'TWELVE MONTHS OF FORTUNE'}   ✦`, 540, 144, 840)
  ctx.font = 'bold 84px Georgia'
  ctx.fillText(title, 540, 272)
  ctx.fillStyle = cream
  ctx.font = '39px Georgia'
  ctx.fillText(`You will experience ${count} of 12 lucky months`, 540, 358)
  order.forEach((month, i) => {
    const x = i < 6 ? 105 : 565
    const y = 498 + (i % 6) * 88
    ctx.textAlign = 'left'
    ctx.fillStyle = i < count ? gold : cream
    ctx.font = '26px Georgia'
    ctx.fillText(String(i + 1), x, y)
    ctx.font = '37px Georgia'
    ctx.fillText(months[month], x + 48, y)
    ctx.textAlign = 'right'
    ctx.font = '26px Georgia'
    ctx.fillText((i < count ? '✦ ' : '') + monthLabel(i, count), x + 410, y)
    ctx.fillStyle = '#ffdf845e'
    ctx.fillRect(x, y + 24, 410, 1)
  })
  ctx.textAlign = 'center'
  ctx.fillStyle = cream
  ctx.font = 'italic 34px Georgia'
  text.split('. ').forEach((line, i, lines) => {
    ctx.fillText(
      line + (i < lines.length - 1 ? '.' : ''),
      540,
      1080 + i * 52,
      860,
    )
  })
  ctx.fillStyle = gold
  ctx.font = '50px serif'
  ctx.fillText('福', 540, 1240)
  const png = atob(canvas.toDataURL('image/png').split(',')[1])
  const bytes = new Uint8Array(png.length)
  for (let i = 0; i < png.length; i++) bytes[i] = png.charCodeAt(i)
  return new File([bytes], 'twelve-months-of-fortune.png', { type: 'image/png' })
}

const images = new WeakMap<number[], { heading: string; file: File }>()

export default function ShareFortune({
  order,
  name,
  setName,
  close,
}: {
  order: number[]
  name: string
  setName: (name: string) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = namedTitle(name)
  const [preview, setPreview] = useState(() => images.get(order))
  const image = preview?.heading === heading ? preview.file : undefined
  const [message, setMessage] = useState('')
  const [manual, setManual] = useState(false)
  const url = fortuneUrl(order, name)
  const fileShare = image && navigator.canShare?.({ files: [image] })

  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])

  useEffect(() => {
    if (image) return
    let active = true
    // Wait for typing to pause before rendering a new full-size PNG.
    const timer = setTimeout(async () => {
      try {
        const file = await renderFortune(order, heading)
        if (!active) return
        const result = { heading, file }
        images.set(order, result)
        setPreview(result)
      } catch {
        if (active) setMessage('Image unavailable. You can still copy your link.')
      }
    }, 180)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [order, heading, image])

  function save() {
    if (!image) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(image)
    link.download = image.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Link copied.')
    } catch {
      setManual(true)
      setMessage('Select and copy this link.')
    }
  }

  async function share() {
    try {
      if (image && fileShare) await navigator.share({ files: [image] })
      else await navigator.share({ title: heading || 'Twelve Months of Fortune', url })
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage(
        'Sharing is unavailable here. Save the PNG or copy the link instead.',
      )
    }
  }

  return (
    <dialog
      className="share"
      ref={dialog}
      aria-labelledby="share-title"
      onCancel={close}
    >
      <div className="kicker">福</div>
      <h2 id="share-title">Share your fortune</h2>
      <label className="name-field">
        Your name (optional)
        <input
          autoComplete="off"
          maxLength={nameLimit}
          value={name}
          placeholder="Aurora"
          onChange={event => {
            setName(event.target.value)
            setMessage('')
            setManual(false)
          }}
        />
      </label>
      <p className="name-preview">{heading || 'Your name will appear on the image and shared link.'}</p>
      <button
        className="primary"
        disabled={!image}
        onClick={save}
        aria-label="Save as PNG"
      >
        Save as PNG
      </button>
      <button className="secondary" onClick={copyLink}>
        Copy link
      </button>
      {typeof navigator.share === 'function' && (
        <button className="secondary" disabled={!image} onClick={share}>
          {fileShare ? 'Share image…' : 'Share link…'}
        </button>
      )}
      {manual && (
        <input
          aria-label="Fortune link"
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
        />
      )}
      <div role="status">{message}</div>
      <button className="help" onClick={close}>
        Close
      </button>
    </dialog>
  )
}
