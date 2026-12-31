// Run after build:v2. Serve the real static files under a nested base.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const root = resolve('dist/v2-preview')
const gallery = resolve(process.env.ANCHORSCAD_GALLERY || '../anchorscad-browser/docs')
const types = new Map(Object.entries({
  '.css':'text/css', '.js':'text/javascript', '.html':'text/html',
  '.svg':'image/svg+xml', '.json':'application/json', '.png':'image/png',
}))
for (const filename of await readdir(root+'/assets')) {
  if (filename.endsWith('.js')) {
    assert.doesNotMatch(await readFile(root+'/assets/'+filename,'utf8'),
      /Enable assistance|Show Gryth debug panel|__assistance\/|Accept pairing|Stop sharing/)
  }
}
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url,'http://localhost')
    assert(url.pathname.startsWith('/gallery/'))
    const name = url.pathname.slice('/gallery/'.length)
    const folder = name === 'status.json' || name.startsWith('output/') ? gallery : root
    const path = resolve(folder, name === 'v2/' ? 'v2/index.html' : name)
    assert(path.startsWith(folder+'/'))
    const bytes = await readFile(path)
    response.writeHead(200, {'content-type':types.get(extname(path)) || 'application/octet-stream'})
    response.end(bytes)
  } catch {
    response.writeHead(404).end()
  }
})
const browser = await chromium.launch()
try {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  const origin = 'http://127.0.0.1:'+server.address().port
  const page = await browser.newPage({viewport:{width:1400,height:860}})
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', req => {
    if (!req.url().startsWith(origin+'/') && !req.url().startsWith('blob:')) { errors.push(req.url()) }
  })
  await page.goto(origin+'/gallery/v2/?debug=true')
  const welcome = page.locator('#anchor-about')
  await welcome.waitFor()
  await welcome.getByRole('checkbox').uncheck()
  await page.keyboard.press('Escape')
  await page.locator('#anchor-open').click()
  assert.equal(await page.getByText('Show Gryth debug panel').count(),0)
  await page.keyboard.press('Escape')
  await page.getByRole('searchbox').fill('BoxCylinder')
  await page.locator('.gallery-results button').first().click()
  const panes = page.locator('.inspection:visible')
  await panes.first().locator('summary').click()
  await page.getByRole('button',{name:'Duplicate right'}).click()
  await panes.nth(1).waitFor()
  assert.equal(await panes.nth(1).getByRole('combobox').count(),0)
  await panes.first().getByRole('button',{name:'Zoom in'}).click()
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('.inspection img')]
    return images.length === 2 && images.every(img=>img.naturalWidth>0) && images[0].naturalWidth===images[1].naturalWidth
  })
  assert.deepEqual(await panes.locator('button[title="Reset zoom"]').allTextContents(),['125%','100%'])
  for (const width of [850,390,1400]) {
    await page.setViewportSize({width,height:800})
    await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth)
  }
  await panes.nth(1).waitFor()
  await page.reload()
  await page.getByRole('searchbox').waitFor()
  assert.equal(await welcome.count(),0)
  assert.equal((await page.request.get(origin+'/__assistance/config')).status(),404)
  await page.route('**/status.json', route => route.fulfill({status:500}))
  await page.reload()
  await page.getByRole('button',{name:'Retry'}).first().waitFor()
  await page.unroute('**/status.json')
  await page.getByRole('button',{name:'Retry'}).first().click()
  await page.getByRole('searchbox').waitFor()
  assert.deepEqual(errors,[])
  console.log('Nested production preview passed. Debug excluded, shared PNG and independent zoom, responsive resize, startup preference and gallery retry verified.')
} finally {
  await browser.close()
  server.close()
}
