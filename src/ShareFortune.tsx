import { useEffect, useRef, useState } from 'react'
import {
  fortune,
  fortuneUrl,
  monthLabel,
  months,
  chineseMonths,
  namedTitle,
  nameLimit,
} from './game'

import { useLanguage } from './language'

// Render a portrait keepsake independent of the screen size or browser controls.
async function renderFortune(order: number[], heading: string, zh: boolean) {
  const count = order.indexOf(0) + 1
  const { title, text } = fortune(count, zh)
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')!
  const blossoms = new Image()
  const valley = new Image()
  blossoms.src = '/blossoms.svg'
  valley.src = '/valley.svg'
  await Promise.all([blossoms.decode(), valley.decode()])

  const sky = ctx.createRadialGradient(540, 600, 0, 540, 600, 820)
  sky.addColorStop(0, '#851220')
  sky.addColorStop(1, '#400315')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.drawImage(valley, 0, 1050, 1080, 300)
  ctx.strokeStyle = '#e4b761'
  ctx.lineWidth = 2
  ctx.strokeRect(32, 32, 1016, 1286)
  ctx.strokeRect(40, 40, 1000, 1270)
  ctx.save()
  ctx.drawImage(blossoms, 0, 0, 250, 353)
  ctx.translate(1080, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(blossoms, 0, 0, 250, 353)
  ctx.restore()
  const gold = '#ffdc83'
  const cream = '#fff1d7'
  ctx.textAlign = 'center'
  ctx.fillStyle = gold
  ctx.font = heading ? 'bold 50px Georgia' : '32px Georgia'
  ctx.fillText(
    `✦   ${heading || (zh ? '十二月算命' : 'TWELVE MONTHS OF FORTUNE')}   ✦`,
    540,
    144,
    650,
  )
  ctx.font = '600 94px "Cormorant Garamond", Georgia, serif'
  ctx.fillText(title, 540, 272, 770)
  ctx.fillStyle = cream
  ctx.font = '39px Georgia'
  ctx.fillText(
    zh
      ? `新的一年，12 个月中有 ${count} 个幸运月`
      : `You have ${count} lucky ${count === 1 ? 'month' : 'months'} this year`,
    540,
    358,
  )
  order.forEach((month, i) => {
    const x = i < 6 ? 105 : 565
    const y = 498 + (i % 6) * 88
    ctx.textAlign = 'left'
    ctx.fillStyle = i < count ? gold : cream
    ctx.font = '26px Georgia'
    ctx.fillText(String(i + 1), x, y)
    ctx.font = '37px Georgia'
    ctx.fillText(zh ? chineseMonths[month] : months[month], x + 48, y)
    ctx.textAlign = 'right'
    ctx.font = '26px Georgia'
    ctx.fillText((i < count ? '✦ ' : '') + monthLabel(i, count, zh), x + 410, y)
    ctx.fillStyle = '#ffdf845e'
    ctx.fillRect(x, y + 24, 410, 1)
  })
  ctx.textAlign = 'center'
  ctx.fillStyle = cream
  ctx.font = 'italic 34px Georgia'
  const sentences = zh ? text.split(/(?<=。)/) : text.split('. ')
  sentences.forEach((line, i, lines) => {
    ctx.fillText(
      line + (!zh && i < lines.length - 1 ? '.' : ''),
      540,
      1080 + i * 52,
      860,
    )
  })
  ctx.fillStyle = gold
  ctx.font = '50px serif'
  ctx.fillText('福', 540, 1240)
  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) =>
      blob ? resolve(blob) : reject(new Error('PNG export failed')),
    )
  })
  return new File([png], 'twelve-months-of-fortune.png', { type: 'image/png' })
}

const images = new WeakMap<
  number[],
  { heading: string; zh: boolean; file: File }
>()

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
  const { zh } = useLanguage()
  const heading = namedTitle(name, zh)
  const [preview, setPreview] = useState(() => images.get(order))
  const image =
    preview?.heading === heading && preview.zh === zh ? preview.file : undefined
  const [message, setMessage] = useState('')
  const [manual, setManual] = useState(false)
  const url = fortuneUrl(order, name, zh)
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
        const file = await renderFortune(order, heading, zh)
        if (!active) return
        const result = { heading, file, zh }
        images.set(order, result)
        setPreview(result)
      } catch {
        if (active)
          setMessage(
            zh
              ? '图片生成失败，仍可复制链接。'
              : 'Image unavailable. You can still copy your link.',
          )
      }
    }, 180)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [order, heading, image, zh])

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
      setMessage(zh ? '链接已复制。' : 'Link copied.')
    } catch {
      setManual(true)
      setMessage(zh ? '请选中并复制下方链接。' : 'Select and copy this link.')
    }
  }

  async function share() {
    try {
      if (image && fileShare) await navigator.share({ files: [image] })
      else
        await navigator.share({
          title: heading || (zh ? '十二月算命' : 'Twelve Months of Fortune'),
          url,
        })
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage(
        zh
          ? '当前无法直接分享，请保存图片或复制链接。'
          : 'Sharing is unavailable here. Save the PNG or copy the link instead.',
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
      <h2 id="share-title">{zh ? '分享你的运势' : 'Share your fortune'}</h2>
      <label className="name-field">
        {zh ? '你的名字（选填）' : 'Your name (optional)'}
        <input
          autoComplete="off"
          maxLength={nameLimit}
          value={name}
          placeholder={zh ? '小明' : 'Aurora'}
          onChange={(event) => {
            setName(event.target.value)
            setMessage('')
            setManual(false)
          }}
        />
      </label>
      <p className="name-preview">
        {heading ||
          (zh
            ? '名字会显示在分享的图片和链接中。'
            : 'Your name will appear on the image and shared link.')}
      </p>
      <button
        className="primary"
        disabled={!image}
        onClick={save}
        aria-label={zh ? '保存图片' : 'Save as PNG'}
      >
        {zh ? '保存图片' : 'Save as PNG'}
      </button>
      <button className="secondary" onClick={copyLink}>
        {zh ? '复制链接' : 'Copy link'}
      </button>
      {typeof navigator.share === 'function' && (
        <button className="secondary" disabled={!image} onClick={share}>
          {zh
            ? fileShare
              ? '分享图片…'
              : '分享链接…'
            : fileShare
              ? 'Share image…'
              : 'Share link…'}
        </button>
      )}
      {manual && (
        <input
          aria-label={zh ? '运势链接' : 'Fortune link'}
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
        />
      )}
      <div role="status">{message}</div>
      <button className="help" onClick={close}>
        {zh ? '关闭' : 'Close'}
      </button>
    </dialog>
  )
}
