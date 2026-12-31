// Requires the local combined gallery and the Gryth window controls.
import assert from 'node:assert/strict'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.VIEWER_URL || 'http://127.0.0.1:5279/v2/')
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname))

async function rotate(page,canvas) {
  const rect = await canvas.boundingBox()
  const x = rect.x + rect.width/2
  const y = rect.y + rect.height/2
  await page.mouse.move(x,y)
  const before = await canvas.screenshot()
  await page.mouse.down()
  await page.mouse.move(x+130,y+80,{steps:10})
  await page.mouse.up()
  assert(!before.equals(await canvas.screenshot()),'Drag must rotate the model')
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage({viewport:{width:2340,height:920}})
  const errors = []
  const watch = target => target.on('pageerror',error=>errors.push(error.message))
  watch(page)
  page.setDefaultTimeout(9000)
  await page.goto(base.href)
  await page.locator('#anchor-about').getByRole('checkbox').uncheck()
  await page.keyboard.press('Escape')
  await page.getByRole('searchbox').fill('BanisterBracket')
  await page.locator('.gallery-results button').first().click()
  await page.getByRole('button',{name:'Show 3D',exact:true}).click()
  const panes = page.locator('.scene-pane:visible')
  await panes.first().locator('canvas').waitFor()
  await panes.first().locator('summary').click()
  await panes.first().getByRole('button',{name:'Duplicate right'}).click()
  const second = panes.nth(1).locator('canvas')
  await second.waitFor()
  await second.evaluate(canvas=>{
    const gl = canvas.getContext('webgl2')
    window.sameRenderer = () => canvas.isConnected && canvas.getContext('webgl2')===gl && !gl.isContextLost()
  })
  const width = (await panes.first().boundingBox()).width
  const detach = async () => {
    const pending = page.waitForEvent('popup')
    await page.getByRole('button',{name:'Open in new window: 3D 2',exact:true}).click()
    const child = await pending
    watch(child)
    child.setDefaultTimeout(6000)
    await child.locator('.scene-pane canvas').waitFor()
    await page.getByRole('tab',{name:'3D 2',exact:true}).waitFor({state:'detached'})
    await page.waitForFunction(w=>document.querySelector('.scene-pane')?.clientWidth>w*1.5,width)
    assert.equal(await page.getByText('Focus window',{exact:true}).count(),0)
    return child
  }
  const child = await detach()
  const canvas = child.locator('.scene-pane canvas')
  const sibling = panes.first().locator('canvas')
  const before = await sibling.screenshot()
  await rotate(child,canvas)
  assert(before.equals(await sibling.screenshot()),'Sibling view changed')
  for (const [width,height] of [[750,560],[750,440],[580,760],[750,560]]) {
    await child.setViewportSize({width,height})
    await child.waitForFunction(([w,h])=>{
      const c = document.querySelector('.scene-pane canvas')
      return innerWidth===w && innerHeight===h && c && c.clientWidth===w &&
        c.width===Math.floor(c.clientWidth*devicePixelRatio) &&
        c.height===Math.floor(c.clientHeight*devicePixelRatio)
    },[width,height])
  }
  await page.locator('#anchor-open').click()
  await page.getByRole('button',{name:'New desktop',exact:true}).click()
  await page.locator('.anchor-bar strong').filter({hasText:'Desktop 2'}).waitFor()
  await rotate(child,canvas)
  assert(await page.evaluate(()=>window.sameRenderer()))
  await page.locator('#anchor-open').click()
  await page.locator('.desktop-choice').filter({hasText:'Desktop 1 ·'}).click()
  await page.bringToFront()
  await page.locator('#anchor-open').click()
  const entry = page.getByRole('button',{name:/3D 2 .*Separate window/})
  await entry.click()
  await child.waitForFunction(()=>document.hasFocus())
  assert.equal(await panes.count(),1)
  await child.getByRole('button',{name:'Dock back'}).click()
  await second.waitFor()
  assert.equal((await panes.first().boundingBox()).width,width)
  assert(await page.evaluate(()=>window.sameRenderer()))
  await rotate(page,second)
  const again = await detach()
  await again.setViewportSize({width:1550,height:800})
  await again.locator('.anchor-duplicate summary').click()
  assert(await again.getByRole('button',{name:'Duplicate right'}).isDisabled())
  await again.getByRole('button',{name:'Duplicate as tab'}).click()
  await page.getByRole('tab',{name:'3D 3',exact:true}).waitFor()
  assert(await page.evaluate(()=>window.sameRenderer()))
  await page.getByRole('button',{name:'Close 3D 3',exact:true}).click()
  await again.close()
  await page.locator('#anchor-open').click()
  await page.getByRole('button',{name:/^3D 2/}).waitFor({state:'detached'})
  assert.equal(await panes.count(),1)
  await page.reload()
  await panes.first().locator('canvas').waitFor()
  assert.equal(await panes.count(),1)
  assert.deepEqual(errors,[])
  console.log('Passed detached Arcball, resize, desktop switch, window close, dock back and WebGL identity')
} finally { await browser.close() }
