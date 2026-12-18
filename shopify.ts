import { shows, type Line, type Variant, type Product } from './catalog.ts'

export interface Store {
  domain: string
  token: string
}
export function storefront({ domain, token }: Store, send = fetch) {
  async function request(query: string, variables: object) {
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain) || !token)
      throw Error('Store configuration incomplete.')
    const res = await send('https://' + domain + '/api/2026-10/graphql.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) throw Error('Store unavailable.')
    const { errors, data } = await res.json()
    if (errors?.length || !data) throw Error('Store response incomplete.')
    return data
  }

  async function catalog(): Promise<Product[]> {
    const fields = shows.map(
      (_, i) =>
        'p' +
        i +
        ': product(handle:$h' +
        i +
        ') { description variants(first:100){ pageInfo { hasNextPage } nodes { id title availableForSale price { amount currencyCode } image { url altText } } } }',
    )
    const query =
      'query Collection(' +
      shows.map((_, i) => '$h' + i + ':String!').join(',') +
      ') {' +
      fields.join(' ') +
      '}'
    const data = await request(query, Object.fromEntries(shows.map((s, i) => ['h' + i, s.handle])))
    const products = shows.map((s, i) => {
      const item = data['p' + i]
      if (item?.variants.pageInfo.hasNextPage) throw Error('Too many variants')
      const variants: Variant[] = item?.variants.nodes || []
      return { ...s, description: item?.description, variants }
    })
    if (!products.some((p) => p.variants.length)) throw Error('No matching products.')
    return products
  }

  async function checkout(lines: Line[]) {
    if (!lines.length) throw Error('Empty bag')
    const { cartCreate } = await request(
      `mutation Bag($lines:[CartLineInput!]!){
      cartCreate(input:{lines:$lines}){
        userErrors{message} warnings{message}
        cart{checkoutUrl lines(first:100){nodes{quantity merchandise{... on ProductVariant{id}}}}}
      }}`,
      { lines: lines.map((l) => ({ merchandiseId: l.id, quantity: l.qty })) },
    )
    const { cart, userErrors, warnings } = cartCreate
    if (
      !cart ||
      userErrors?.length ||
      warnings?.length ||
      cart.lines.nodes.length !== lines.length ||
      !lines.every((l) =>
        cart.lines.nodes.some(
          (n: { quantity: number; merchandise: { id: string } }) =>
            n.merchandise.id === l.id && n.quantity === l.qty,
        ),
      )
    )
      throw Error('Check quantities and availability.')
    const url = new URL(cart.checkoutUrl)
    if (url.protocol !== 'https:') throw Error('Invalid checkout.')
    return url.href
  }
  return { catalog, checkout }
}
