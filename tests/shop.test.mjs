import test from 'node:test'
import assert from 'node:assert/strict'
import { previews, readBag, changeQty, resolveBag, money, fromPrice } from '../catalog.ts'
import { storefront } from '../shopify.ts'

const [s, m] = previews[0].variants
test('duplicate lines merge, sizes stay distinct and removal is exact', () => {
  const lines = changeQty(changeQty(changeQty([], s.id, 1), s.id, 1), m.id, 1)
  assert.deepEqual(lines, [
    { id: s.id, qty: 2 },
    { id: m.id, qty: 1 },
  ])
  assert.equal(resolveBag(lines, previews)[1].variant.title, 'M')
  assert.deepEqual(changeQty(lines, s.id, -2), [{ id: m.id, qty: 1 }])
  assert.equal(money(s.price, 2), '$90')
  assert.equal(changeQty(lines, s.id, 1000)[0].qty, 99)
})
test('invalid or duplicate persisted entries cannot alter prices or totals', () => {
  const line = { id: m.id, qty: 3 }
  assert.deepEqual(
    readBag([{ ...line, price: 0 }, null, line, { qty: 1.5, id: s.id }, { qty: -1, id: 'x' }]),
    [line],
  )
  assert.deepEqual(readBag({}), [])
  assert.equal(resolveBag([{ id: 'archived', qty: 1 }], previews)[0].variant, undefined)
})
test('only available variants count towards starting price', () => {
  assert.equal(fromPrice({ ...previews[0], variants: [{ ...m, availableForSale: false }] }), 'Sold out')
  assert.equal(
    fromPrice({ ...previews[0], variants: [s, { ...m, price: { ...m.price, amount: '55' } }] }),
    'From $45',
  )
})
const config = { domain: 'example.myshopify.com', token: 'dummy-public-value' }
const response = (data) => Response.json({ data })
test('live catalog fails closed for missing handles and unavailable networks', async () => {
  const store = storefront(config, async (_, options) => {
    assert.equal(JSON.parse(options.body).variables.h0, previews[0].handle)
    return response({
      p0: { description: 'Tee', variants: { pageInfo: { hasNextPage: false }, nodes: [s] } },
    })
  })
  const items = await store.catalog()
  assert.equal(items[0].variants.length, 1)
  assert.equal(fromPrice(items[1]), 'Unavailable')
  await assert.rejects(storefront(config, async () => response({})).catalog())
  await assert.rejects(storefront(config, async () => new Response('', { status: 503 })).catalog())
  await assert.rejects(storefront({ ...config, domain: 'not-a-store' }, async () => response({})).catalog())
})
const lines = [{ id: s.id, qty: 2 }]
const cart = {
  checkoutUrl: 'https://example.myshopify.com/checkout',
  lines: { nodes: [{ quantity: 2, merchandise: { id: s.id } }] },
}
test('checkout sends only variant ids and quantities', async () => {
  const store = storefront(config, async (_, options) => {
    assert.deepEqual(JSON.parse(options.body).variables.lines, [{ merchandiseId: s.id, quantity: 2 }])
    return response({ cartCreate: { cart, userErrors: [], warnings: [] } })
  })
  assert.equal(await store.checkout(lines), cart.checkoutUrl)
})
test('checkout rejects cart warnings, errors, partial lines and invalid links', async () => {
  for (const result of [
    { cart, warnings: [{}] },
    { cart, userErrors: [{}] },
    { cart: { ...cart, lines: { nodes: [] } } },
    { cart: { ...cart, checkoutUrl: 'http://example.com' } },
    { cart: null },
  ]) {
    await assert.rejects(storefront(config, async () => response({ cartCreate: result })).checkout(lines))
  }
})
