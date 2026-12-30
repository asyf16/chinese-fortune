import { useEffect, useRef, useState } from 'react'
import { fortune, fortuneHash, monthLabel, months } from './game'

// Render a portrait keepsake independent of the screen size or browser controls.
async function renderFortune(order: number[]) {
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
  ctx.font = '32px Georgia'
  ctx.fillText('✦   TWELVE MONTHS OF FORTUNE   ✦', 540, 144)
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

const images = new WeakMap<number[], Promise<File>>()

export default function ShareFortune({
  order,
  close,
}: {
  order: number[]
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [image, setImage] = useState<File>()
  const [message, setMessage] = useState('')
  const [manual, setManual] = useState(false)
  const url = location.origin + location.pathname + fortuneHash(order)
  const fileShare = image && navigator.canShare?.({ files: [image] })

  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    let active = true
    const preview = images.get(order) ?? renderFortune(order)
    images.set(order, preview)
    preview
      .then((file) => {
        if (active) setImage(file)
      })
      .catch(() => {
        images.delete(order)
        if (active)
          setMessage('Image unavailable. You can still copy your link.')
      })
    return () => {
      active = false
      modal.close()
    }
  }, [order])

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
      else await navigator.share({ title: 'Twelve Months of Fortune', url })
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
