export const shows = [
  {
    handle: 'spaghetti-wallet',
    title: 'Spaghetti Wallet',
    lines: ['Spaghetti', 'Wallet'],
    copy: 'Pay pasta, live rich. The only wallet that comes with unlimited refills.',
    color: '#9bd6fc',
    ink: '#3185da',
    print: '/print1.webp',
    hue: '#ffdb32',
    story:
      'A wallet with a bottomless appetite. Our smiling mascot is serving a lifetime of questionable financial decisions, one noodle at a time.',
  },
  {
    handle: 'sisyphus-sour-spheres',
    title: 'Sisyphus Sour Spheres',
    lines: ['Sisyphus', 'Sour Spheres'],
    copy: 'Endlessly repeating flavor. You’ll never get over how good they are.',
    color: '#f9b5d4',
    ink: '#e7699f',
    print: '/print2.webp',
    hue: '#ffdc32',
    story:
      'A candy commercial stuck on repeat. One boulder, one hill, and a flavor that keeps rolling back down just when you think it’s over.',
  },
  {
    handle: 'brutal-os',
    title: 'Brutal-O’s',
    lines: ['Brutal-O’s', 'Cereal'],
    copy: 'Honestly, it’s food. A concrete start to an otherwise ordinary morning.',
    color: '#ffce75',
    ink: '#ef8530',
    print: '/print3.webp',
    hue: '#adeb91',
    story:
      'Breakfast in a world built entirely from concrete. A smiling tower block, a bowl of tiny buildings and a very generous serving of optimism.',
  },
]
export type Show = (typeof shows)[number]
export type Variant = {
  id: string
  title: string
  availableForSale: boolean
  price: { amount: string; currencyCode: string }
  image?: { url: string; altText?: string }
}
export type Product = Show & { variants: Variant[]; description?: string }
export type Line = { id: string; qty: number }

export const previews: Product[] = shows.map((show) => ({
  ...show,
  variants: ['S', 'M', 'L', 'XL', 'XXL'].map((size) => ({
    id: show.handle + '-' + size,
    title: size,
    availableForSale: true,
    price: { amount: '45.00', currencyCode: 'USD' },
  })),
}))

export function readBag(raw: unknown): Line[] {
  if (!Array.isArray(raw)) return []
  const rows: Line[] = []
  for (const item of raw) {
    if (
      typeof item?.id === 'string' &&
      item.id.length < 150 &&
      Number.isSafeInteger(item.qty) &&
      item.qty > 0 &&
      item.qty <= 99 &&
      !rows.some((r) => r.id === item.id)
    ) {
      rows.push({ id: item.id, qty: item.qty })
    }
  }
  return rows.slice(0, 100)
}

export function changeQty(lines: Line[], id: string, delta: number) {
  if (!Number.isSafeInteger(delta)) return lines
  const old = lines.find((row) => row.id === id)
  const qty = Math.min(99, (old?.qty || 0) + delta)
  if (qty <= 0) return lines.filter((l) => l.id !== id)
  return old ? lines.map((l) => (l.id === id ? { id, qty } : l)) : [...lines, { id, qty }]
}

export function resolveBag(lines: Line[], products: Product[]) {
  return lines.map((line) => {
    const product = products.find((p) => p.variants.some((v) => v.id === line.id))
    const variant = product?.variants.find((v) => v.id === line.id)
    return { ...line, product, variant }
  })
}

export const money = (price: Variant['price'], qty = 1) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: price.currencyCode,
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.max(
      2,
      new Intl.NumberFormat('en', { style: 'currency', currency: price.currencyCode }).resolvedOptions()
        .maximumFractionDigits ?? 2,
    ),
  }).format(Number(price.amount) * qty)

export function fromPrice(p: Product) {
  if (!p.variants.length) return 'Unavailable'
  const prices = p.variants.filter((v) => v.availableForSale).map((v) => Number(v.price.amount))
  if (!prices.length) return 'Sold out'
  return (
    (Math.max(...prices) > Math.min(...prices) ? 'From ' : '') +
    money({ ...p.variants[0].price, amount: String(Math.min(...prices)) })
  )
}
