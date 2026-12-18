import { useState, useEffect, useRef, useCallback, type ReactNode, type CSSProperties } from 'react'
import {
  AudioLines,
  VolumeX,
  ShoppingBag,
  Heart,
  ChevronLeft,
  ChevronRight,
  X,
  Minus,
  Plus,
  Menu,
  Radio,
  Maximize2,
  Download,
  Check,
  Trash2,
  ZoomIn,
  ZoomOut,
  Shirt,
} from 'lucide-react'
import {
  shows,
  previews,
  changeQty,
  resolveBag,
  readBag,
  money,
  fromPrice,
  type Product,
  type Show,
  type Variant,
} from './catalog'
import { storefront } from './shopify'
import { Tee, Spark, Buddy } from './components/Artwork'

const domain = import.meta.env.VITE_SHOPIFY_DOMAIN || ''
const token = import.meta.env.VITE_SHOPIFY_PUBLIC_TOKEN || ''
const live = !!(domain || token)
const shop = storefront({ domain, token })
const empty = shows.map((s) => ({ ...s, variants: [] }))
const storageKey = 'keyfabe.bag.v1.' + (domain || 'preview')
const pad = (n: number) => String(n).padStart(2, '0')
const theme = (p: Show) => ({ '--sky': p.color, '--dots': p.ink, '--accent': p.hue }) as CSSProperties
const productLink = (p: Show) => '#tee/' + p.handle
const printLink = (p: Show) => '#print/' + p.handle
const pageTitle = document.title

function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
function readSaved() {
  const saved = read('keyfabe.saved.v1')
  return shows.filter((p) => Array.isArray(saved) && saved.includes(p.handle)).map((p) => p.handle)
}

let audio: AudioContext | undefined
function blip(freq: number) {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
    const wave = audio.createOscillator(),
      volume = audio.createGain(),
      t = audio.currentTime
    wave.type = 'sine'
    wave.frequency.setValueAtTime(freq, t)
    wave.frequency.exponentialRampToValueAtTime(freq * 1.6, t + 0.08)
    volume.gain.setValueAtTime(0.06, t)
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.13)
    wave.connect(volume).connect(audio.destination)
    wave.start()
    wave.stop(t + 0.14)
  } catch {
    /* Audio is optional. */
  }
}

function Brand() {
  return (
    <a className="logo" href="#home" aria-label="keyfabe home">
      keyfabe<sup>™</sup>
    </a>
  )
}
function Ticker() {
  return (
    <div className="ticker" aria-hidden="true">
      <div>
        {[0, 1, 2, 3].map((n) => (
          <span key={n}>
            Streetwear from a parallel ad break <b>✳</b> You are inside the ad <b>✳</b> Keyfabe Studios{' '}
            <b>✳</b>{' '}
          </span>
        ))}
      </div>
    </div>
  )
}

function Panel({ children, label, wide = false }: { children: ReactNode; label: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    const origin = document.activeElement
    dialog.showModal()
    document.body.classList.add('locked')
    return () => {
      dialog.close()
      document.body.classList.remove('locked')
      if (origin instanceof HTMLElement) origin.focus({ preventScroll: true })
    }
  }, [])
  function close() {
    location.hash = 'closed'
  }
  return (
    <dialog
      className={wide ? 'wide' : 'side'}
      aria-label={label}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="panel">
        <button autoFocus aria-label="Close" className="icon close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}

function ProductView({
  item,
  add,
  save,
  status,
  retry,
}: {
  item: Product
  add: (v: Variant) => void
  save: ReactNode
  status: string
  retry: () => void
}) {
  const [view, setView] = useState('Tee')
  const [choice, choose] = useState('')
  const selected = item.variants.find((v) => v.id === choice && v.availableForSale)
  const photo = selected?.image || item.variants.find((v) => v.image)?.image
  const [prompt, setPrompt] = useState(false)
  const hasStock = item.variants.some((v) => v.availableForSale)
  const label = item.variants.some((v) => v.title.includes('/')) ? 'Option' : 'Size'
  return (
    <div className="product-view" style={theme(item)}>
      <div className="media">
        {view === 'Tee' ? (
          photo ? (
            <img className="photo" src={photo.url} alt={photo.altText || item.title} />
          ) : (
            <Tee item={item} />
          )
        ) : (
          <a className="flat" href={printLink(item)}>
            <img src={item.print} alt={'Enlarge ' + item.title + ' art'} />
            <Maximize2 />
          </a>
        )}
        <div className="switch">
          {['Tee', 'Print'].map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="info">
        <div className="flex">
          <span className="mono">Graphic tee</span>
          {save}
        </div>
        <h2>{item.title}</h2>
        {status === 'loading' ? (
          <p role="status">Checking availability…</p>
        ) : status === 'error' ? (
          <p role="alert">
            We couldn’t load the store.{' '}
            <button className="under" onClick={retry}>
              Retry
            </button>
          </p>
        ) : (
          <>
            <strong className="price">{selected ? money(selected.price) : fromPrice(item)}</strong>
            <p>{item.copy}</p>
            {hasStock && (
              <fieldset>
                <legend>{label}</legend>
                <div className="sizes">
                  {item.variants.map((v) => (
                    <button
                      key={v.id}
                      aria-pressed={choice === v.id}
                      disabled={!v.availableForSale}
                      onClick={() => {
                        choose(v.id)
                        setPrompt(false)
                        setView('Tee')
                      }}
                    >
                      {v.title === 'Default Title' ? 'One size' : v.title}
                    </button>
                  ))}
                </div>
                {prompt && <span role="alert">Choose an available {label.toLowerCase()} first.</span>}
              </fieldset>
            )}
            <button
              className="pill full"
              disabled={!hasStock}
              onClick={() => (selected ? add(selected) : setPrompt(true))}
            >
              <ShoppingBag />
              {hasStock ? 'Add to bag' : 'Unavailable'}
            </button>
            {!live && (
              <p className="note">
                Preview only · Illustrative mockup, price and sizes. No payment will be taken.
              </p>
            )}
            {live && item.description && (
              <details open>
                <summary>Product details</summary>
                <p>{item.description}</p>
              </details>
            )}
            <details>
              <summary>Behind the print</summary>
              <p>{item.story}</p>
            </details>
          </>
        )}
      </div>
    </div>
  )
}

function PrintView({ item, index }: { item: Show; index: number }) {
  const [zoom, setZoom] = useState(false)
  return (
    <div className="print-view" style={theme(item)}>
      <div className="poster">
        <button
          aria-label={zoom ? 'Zoom out' : 'Zoom in'}
          className={zoom ? 'zoom' : ''}
          onClick={() => setZoom(!zoom)}
        >
          <img src={item.print} alt={item.title} />
          {zoom ? <ZoomOut /> : <ZoomIn />}
        </button>
      </div>
      <div className="info">
        <div className="mono">Print archive / {pad(index + 1)}</div>
        <h2>{item.title}</h2>
        <p>{item.story}</p>
        <a href={productLink(item)} className="pill">
          <Shirt />
          Shop this tee
        </a>
        <div className="carousel">
          <a className="circle" href={printLink(shows[(index + 2) % 3])} aria-label="Previous print">
            <ChevronLeft />
          </a>
          <a className="circle" href={printLink(shows[(index + 1) % 3])} aria-label="Next print">
            <ChevronRight />
          </a>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [index, select] = useState(0)
  const [hash, route] = useState(location.hash)
  const [products, setProducts] = useState<Product[]>(live ? empty : previews)
  const [status, setStatus] = useState(live ? 'loading' : 'ok')
  const [saved, setSaved] = useState(readSaved)
  const [bag, setBag] = useState(() => readBag(read(storageKey)))
  const [sound, setSound] = useState(false)
  const [message, notify] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, fail] = useState(false)
  const [storageError, warn] = useState(false)
  const [added, celebrate] = useState(false)
  const touch = useRef<[number, number] | null>(null)
  const dragged = useRef(false)
  const item = products[index]
  const [page, id] = hash.slice(1).split('/')
  const detail = products.find((p) => p.handle === id)
  const count = bag.reduce((n, r) => n + r.qty, 0)
  const rows = resolveBag(bag, products)
  const valid =
    !!count &&
    rows.every((r) => r.variant?.availableForSale) &&
    new Set(rows.map((r) => r.variant?.price.currencyCode)).size === 1
  const total = valid
    ? money({
        amount: String(rows.reduce((sum, r) => sum + Number(r.variant!.price.amount) * r.qty, 0)),
        currencyCode: rows[0].variant!.price.currencyCode,
      })
    : '—'
  const load = useCallback(async () => {
    if (!live) return
    setStatus('loading')
    try {
      setProducts(await shop.catalog())
      setStatus('ok')
    } catch {
      setStatus('error')
    }
  }, [])
  useEffect(() => {
    load()
    const listener = () => route(location.hash)
    window.addEventListener('hashchange', listener)
    return () => window.removeEventListener('hashchange', listener)
  }, [load])
  useEffect(() => {
    document.title = detail ? detail.title + ' · keyfabe' : pageTitle
    if (['shop', 'home', 'about'].includes(page))
      requestAnimationFrame(() => document.getElementById(page)?.scrollIntoView())
  }, [page, detail])
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(bag))
      localStorage.setItem('keyfabe.saved.v1', JSON.stringify(saved))
    } catch {
      warn(true)
    }
  }, [bag, saved])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(''), 1800)
      return () => clearTimeout(t)
    }
  }, [message])
  useEffect(() => {
    if (added) {
      const t = setTimeout(() => celebrate(false), 2200)
      return () => clearTimeout(t)
    }
  }, [added])
  function tune(step: number) {
    select((i) => (i + step + products.length) % products.length)
    if (sound) blip(320)
  }
  function save(p: Product) {
    const liked = saved.includes(p.handle)
    return (
      <button
        className="icon heart"
        aria-label={(liked ? 'Unsave ' : 'Save ') + p.title}
        aria-pressed={liked}
        onClick={() => {
          setSaved((old) => (liked ? old.filter((s) => s !== p.handle) : [...old, p.handle]))
          notify(liked ? 'Removed from favorites' : 'Saved to favorites')
          if (sound) blip(500)
        }}
      >
        <Heart fill={liked ? '#ff5375' : 'none'} />
      </button>
    )
  }
  function change(id: string, delta: number) {
    setBag((b) => changeQty(b, id, delta))
    fail(false)
  }
  function add(v: Variant) {
    if (!v.availableForSale || busy) return
    if ((bag.find((l) => l.id === v.id)?.qty || 0) < 99) {
      change(v.id, 1)
      celebrate(true)
      if (sound) blip(700)
    } else notify('Maximum quantity reached')
    location.hash = 'bag'
  }
  async function checkout() {
    if (!valid || busy || !live) return
    setBusy(true)
    fail(false)
    try {
      const url = await shop.checkout(bag)
      location.assign(url)
    } catch {
      fail(true)
      await load()
    } finally {
      setBusy(false)
    }
  }
  const list = rows.map((r) => r.product?.title + ' — ' + r.variant?.title + ' × ' + r.qty).join('\n')
  const nav = (
    <>
      <a href="#shop">Shop</a>
      <a href={printLink(item)}>Print archive</a>
      <a href="#about">About</a>
    </>
  )
  const cardPrice = (p: Product) =>
    status === 'ok' ? fromPrice(p) : status === 'loading' ? 'Loading…' : 'Check availability'
  return (
    <>
      <a className="skip" href="#shop">
        Skip to shop
      </a>
      <header id="home">
        <div className="wrap bar">
          <button className="icon mobile" aria-label="Open menu" onClick={() => (location.hash = 'menu')}>
            <Menu />
          </button>
          <Brand />
          <nav>{nav}</nav>
          <div className="actions">
            <button
              aria-pressed={sound}
              className="icon sound"
              aria-label={sound ? 'Mute sounds' : 'Enable sounds'}
              onClick={() => {
                if (!sound) blip(440)
                setSound(!sound)
              }}
            >
              {sound ? <AudioLines /> : <VolumeX />}
            </button>
            <a className="icon" aria-label={'Favorites (' + saved.length + ')'} href="#saved">
              <Heart fill={saved.length ? '#ff5375' : 'none'} />
            </a>
            <a className="bag" href="#bag" aria-label={'Bag (' + count + ')'}>
              <ShoppingBag />
              <span>Bag</span> ({count})
            </a>
          </div>
        </div>
      </header>
      <main>
        <section
          aria-label="Featured tees"
          className={'hero channel' + index}
          style={theme(item)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') tune(1)
            if (e.key === 'ArrowLeft') tune(-1)
          }}
          onTouchStart={(e) => {
            const t = e.touches[0]
            dragged.current = false
            touch.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null
          }}
          onTouchEnd={(e) => {
            if (!touch.current) return
            const [x, y] = touch.current,
              t = e.changedTouches[0],
              dist = t.clientX - x
            if (Math.abs(dist) > 50 && Math.abs(dist) > Math.abs(t.clientY - y) * 1.4) {
              dragged.current = true
              tune(dist > 0 ? -1 : 1)
            }
            touch.current = null
          }}
          onClickCapture={(e) => {
            if (dragged.current && e.detail) {
              e.preventDefault()
              e.stopPropagation()
              dragged.current = false
            }
          }}
        >
          <div className="wrap hero-content">
            <div className="headline">
              <div className="air mono">
                <Radio /> On air <i /> Channel {pad(index + 1)}
              </div>
              <div aria-live="polite" aria-atomic="true">
                <div key={item.handle} className="intro">
                  <h1>
                    {item.lines[0]}
                    <br />
                    {item.lines[1]}
                  </h1>
                  <p>{item.copy}</p>
                </div>
              </div>
              <a className="pill hero-buy" href={productLink(item)}>
                <ShoppingBag />
                Shop this tee
              </a>
            </div>
            <div className="stage">
              <div className="halftone" />
              <Spark className="spark sp1" />
              <Spark className="spark sp2" />
              <Spark className="spark sp3" />
              <svg className="speed" aria-hidden="true" viewBox="0 0 94 91">
                <path d="M75 67L7 43Q0 39 11 34ZM83 51L43 8Q37 2 51 2ZM65 81L8 85Q0 79 13 77Z" />
              </svg>
              <a
                key={item.handle}
                className="model"
                href={productLink(item)}
                aria-label={'View ' + item.title + ' tee'}
              >
                <Tee item={item} interactive />
              </a>
              <Buddy
                active={added}
                onTap={() => {
                  if (sound) blip(860)
                }}
              />
              <a href={printLink(item)} className="inspect mono">
                <Maximize2 /> View print
              </a>
            </div>
            <div className="carousel">
              <button className="circle" aria-label="Previous channel" onClick={() => tune(-1)}>
                <ChevronLeft />
              </button>
              <button className="circle" aria-label="Next channel" onClick={() => tune(1)}>
                <ChevronRight />
              </button>
              <div className="steps">
                {shows.map((p, i) => (
                  <button
                    key={p.handle}
                    aria-label={'Show ' + p.title}
                    aria-pressed={index === i}
                    onClick={() => tune(i - index)}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
        <Ticker />
        <section className="wrap collection" id="shop">
          <div className="flex section-title">
            <h2>Shop all</h2>
            <a href={printLink(item)} className="under">
              Print archive
            </a>
          </div>
          <div className="cards">
            {products.map((p) => (
              <article key={p.handle} style={theme(p)}>
                <a href={productLink(p)} className="product">
                  <div className="tile">
                    <Tee item={p} />
                    <img className="pattern" src={p.print} loading="lazy" alt="" />
                  </div>
                  <div className="flex">
                    <h3>{p.title}</h3>
                    <b>{cardPrice(p)}</b>
                  </div>
                  <span>Graphic tee</span>
                </a>
                {save(p)}
              </article>
            ))}
          </div>
          {!live && (
            <p className="note">
              Store preview · Prices, sizes and shirt mockups are illustrative. Checkout is offline.
            </p>
          )}
          {status === 'error' && (
            <p role="alert">
              Store unavailable.{' '}
              <button className="under" onClick={load}>
                Retry
              </button>
            </p>
          )}
        </section>
        <section className="about" id="about">
          <div className="wrap">
            <h2>
              You are
              <br />
              inside the ad.
            </h2>
            <div>
              <p>
                keyfabe makes streetwear for a TV channel that never existed. Every print starts as a
                commercial for something you can’t buy.
              </p>
              <p>The ads are made up. The punchlines are on the shirts.</p>
              <a className="under" href={printLink(shows[0])}>
                Explore the original prints
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap flex">
          <Brand />
          <span className="mono">© keyfabe studios</span>
          <a href="#home" className="under">
            Back to top
          </a>
        </div>
      </footer>
      {page === 'menu' && (
        <Panel label="Menu">
          <div className="drawer">
            <h2>Menu</h2>
            <nav>
              {nav}
              <a href="#saved">Favorites</a>
              <button
                onClick={() => {
                  if (!sound) blip(440)
                  setSound(!sound)
                }}
              >
                Sound {sound ? 'on' : 'off'}
              </button>
            </nav>
          </div>
        </Panel>
      )}
      {page === 'tee' && detail && (
        <Panel key={id} wide label={detail.title}>
          <ProductView item={detail} add={add} save={save(detail)} status={status} retry={load} />
        </Panel>
      )}
      {page === 'print' && detail && (
        <Panel key={id} wide label={'Print: ' + detail.title}>
          <PrintView item={detail} index={products.indexOf(detail)} />
        </Panel>
      )}
      {page === 'saved' && (
        <Panel label="Favorites">
          <div className="drawer">
            <h2>Favorites</h2>
            {storageError && (
              <p role="alert">Browser storage unavailable. Changes will only last this visit.</p>
            )}
            {!saved.length && <p>Tap a heart to save a tee here.</p>}
            {products
              .filter((p) => saved.includes(p.handle))
              .map((p) => (
                <div key={p.handle} className="row">
                  <a href={productLink(p)} className="thumb" style={theme(p)}>
                    <Tee item={p} />
                  </a>
                  <a href={productLink(p)}>
                    {p.title}
                    <br />
                    {cardPrice(p)}
                  </a>
                  {save(p)}
                </div>
              ))}
            <a className="pill full" href="#shop">
              Browse tees
            </a>
          </div>
        </Panel>
      )}
      {page === 'bag' && (
        <Panel label="Shopping bag">
          <div className="drawer">
            <h2>Your bag ({count})</h2>
            {added && count > 0 ? (
              <p className="success" role="status">
                <Check /> Added to bag
              </p>
            ) : null}
            {storageError && (
              <p role="alert">Browser storage unavailable. Changes will only last this visit.</p>
            )}
            {count === 0 ? (
              <p>Your bag is empty.</p>
            ) : status === 'loading' ? (
              <p role="status">Checking your bag…</p>
            ) : status === 'error' ? (
              <p role="alert">
                Can’t reach the store.{' '}
                <button className="under" onClick={load}>
                  Retry
                </button>
              </p>
            ) : (
              <>
                {rows.map(({ id, qty, product, variant }) => (
                  <div className="row" key={id}>
                    {product && (
                      <a
                        href={productLink(product)}
                        className="thumb"
                        aria-label={product.title}
                        style={theme(product)}
                      >
                        {variant?.image ? <img src={variant.image.url} alt="" /> : <Tee item={product} />}
                      </a>
                    )}
                    <div>
                      <strong>{product?.title || 'Unavailable item'}</strong>
                      <small>
                        {variant?.availableForSale ? variant.title : 'Unavailable · remove to continue'}
                      </small>
                      <div className="qty">
                        <button
                          disabled={busy || qty === 1}
                          aria-label="Decrease quantity"
                          onClick={() => change(id, -1)}
                        >
                          <Minus />
                        </button>
                        {qty}
                        <button
                          disabled={busy || qty >= 99 || !variant?.availableForSale}
                          aria-label="Increase quantity"
                          onClick={() => change(id, 1)}
                        >
                          <Plus />
                        </button>
                      </div>
                    </div>
                    <div className="end">
                      {variant && money(variant.price, qty)}
                      <button
                        className="icon"
                        disabled={busy}
                        aria-label="Remove item"
                        onClick={() => change(id, -qty)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="flex total">
                  <strong>Subtotal</strong>
                  <strong>{total}</strong>
                </div>
                {failed && (
                  <p role="alert">
                    Checkout couldn’t start. Check item availability and quantities, then try again.
                  </p>
                )}
                {live ? (
                  <>
                    <p className="note">Shipping, discounts and taxes are confirmed at checkout.</p>
                    <button className="pill full" disabled={!valid || busy} onClick={checkout}>
                      {busy ? 'Connecting…' : 'Checkout'}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="note">
                      Preview bag · Checkout is offline. Save your picks as a text file. No order will be
                      placed.
                    </p>
                    {valid && (
                      <a
                        download="keyfabe-picks.txt"
                        href={
                          'data:text/plain;charset=utf-8,' +
                          encodeURIComponent(
                            'keyfabe — Preview only, not an order\n\n' +
                              list +
                              '\n\nSample subtotal: ' +
                              total,
                          )
                        }
                        className="pill full"
                      >
                        <Download />
                        Save bag list
                      </a>
                    )}
                  </>
                )}
              </>
            )}
            <a className="under continue" href="#shop">
              Continue shopping
            </a>
          </div>
        </Panel>
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  )
}
