// Run against a local V2 development server with the combined Runner gallery.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.VIEWER_URL || 'http://127.0.0.1:5279/v2/')
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname))
const browser = await chromium.launch()
try {
  for (const [shape,format] of [['BanisterBracket','GLB']]) {
    const page = await browser.newPage({viewport:{width:2340,height:920}})
    page.setDefaultTimeout(10000)
    const errors = []
    const responses = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (response.url().endsWith('.' + format.toLowerCase())) { responses.push(response) }
    })
    await page.goto(base.href)
    await page.locator('#anchor-about').waitFor()
    await page.locator('#anchor-about').getByRole('checkbox').uncheck()
    await page.keyboard.press('Escape')
    await page.getByRole('searchbox').fill(shape)
    await page.locator('.gallery-results button').first().click()
    await page.getByRole('button',{name:'Show '+format,exact:true}).click()
    const panes = page.locator('.scene-pane:visible')
    const first = panes.nth(0)
    const second = panes.nth(1)
    await first.locator('canvas').waitFor()
    await first.locator('summary').click()
    await first.getByRole('button',{name:'Duplicate right'}).click()
    await second.locator('canvas').waitFor()
    assert.equal(responses.length,1)
    const original = await responses[0].body()
    const filename = responses[0].url().split('/').pop()

    async function download(pane, action) {
      const pending = page.waitForEvent('download')
      await pane.getByRole('button',{name:action,exact:true}).click()
      const result = await pending
      assert.equal(result.suggestedFilename(),filename + (action === 'Snapshot' ? '_snap.png' : ''))
      return readFile(await result.path())
    }

    await page.context().setOffline(true)
    for (const pane of [first,second]) {
      assert((await download(pane,'Save GLB')).equals(original))
    }
    const still = await download(first,'Snapshot')
    const before = await download(second,'Snapshot')
    const lighting = second.getByRole('button',{name:'Lighting',exact:true})
    const slider = second.getByRole('slider',{name:'Brightness'})
    await lighting.click()
    await slider.press('Home')
    assert.equal(await slider.inputValue(),'10')
    await lighting.click()
    assert(!before.equals(await download(second,'Snapshot')), 'Dim lighting changes snapshot')
    assert(still.equals(await download(first,'Snapshot')), 'Lighting is pane-local')
    await lighting.click()
    await slider.press('End')
    assert.equal(await slider.inputValue(),'200')
    await lighting.click()
    assert(!before.equals(await download(second,'Snapshot')), 'Bright lighting changes snapshot')
    await lighting.click()
    await second.getByRole('button',{name:'Reset lighting'}).click()
    await slider.press('Escape')
    assert(before.equals(await download(second,'Snapshot')), 'Reset restores original lighting')
    const frame = pane => pane.locator('canvas').screenshot().then(bytes=>bytes.toString('base64'))
    const untouched = await frame(first)
    const initial = await frame(second)
    const add = second.getByRole('button',{name:'+ Add light'})
    const color = second.getByLabel('Light 2 color')
    const angle = second.getByLabel('Light 2 Azimuth')
    await lighting.click()
    await add.click()
    // A scrollbar drag can blur the last control without a new focus target.
    await add.evaluate(button=>button.blur())
    await page.waitForTimeout(80)
    assert(await color.isVisible(),'Scrollbar blur leaves lighting open')
    await color.fill('#ff0088')
    await lighting.click()
    const colored = await frame(second)
    assert(initial !== colored,'Added light changes scene')
    await lighting.click()
    const solo = second.getByRole('button',{name:'Solo Light 2'})
    await solo.click()
    await lighting.click()
    const soloFrame = await frame(second)
    assert(soloFrame !== colored,'Solo isolates the new light')
    assert(untouched === await frame(first),'Solo stays in its own pane')
    await lighting.click()
    await solo.click()
    await lighting.click()
    assert(colored === await frame(second),'Solo restores original mix')
    await lighting.click()
    await angle.press('Home')
    await lighting.click()
    assert(colored !== await frame(second),'Moving light changes scene')
    assert(untouched === await frame(first),'Independent lights')
    await lighting.click()
    await solo.click()
    await second.getByRole('button',{name:'Remove Light 2'}).click()
    await slider.press('Escape')
    assert(initial === await frame(second),'Removing light restores appearance')
    const box = await second.locator('canvas').boundingBox()
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await page.mouse.move(box.x+box.width*0.65,box.y+box.height*0.4)
    await page.mouse.wheel(0,-100)
    await page.waitForTimeout(250)
    const zoomed = await download(second,'Snapshot')
    assert(!before.equals(zoomed), 'Wheel zoom must change the view')
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*0.75,box.y+box.height*0.65,{steps:4})
    await page.mouse.up()
    const after = await download(second,'Snapshot')
    assert(!zoomed.equals(after), 'Arcball must change the second snapshot')
    assert(still.equals(await download(first,'Snapshot')), 'Arcball must leave the first pane unchanged')
    for (const [pane,bytes] of [[first,still],[second,after]]) {
      const valid = await pane.locator('canvas').evaluate(async (canvas,content) => {
        const image = await createImageBitmap(new Blob([content],{type:'image/png'}))
        const same = image.width === canvas.width && image.height === canvas.height
        image.close()
        return same
      },new Uint8Array(bytes))
      assert(valid,'Snapshot must decode at the drawing-buffer resolution')
    }
    await page.context().setOffline(false)
    await page.waitForTimeout(1500)
    await lighting.click()
    await add.click()
    const background = second.getByLabel('Background color')
    assert.equal(await background.inputValue(),'#111827')
    // Background changes should not redraw the WebGL model.
    const burst = await background.evaluate(async input=>{
      const canvas = input.closest('.scene-pane').querySelector('canvas')
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
      const frame = () => new Promise(resolve=>requestAnimationFrame(resolve))
      await frame()
      const clear = gl.clear
      let draws = 0
      gl.clear = function(...args) { draws++; return clear.apply(this,args) }
      try {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set
        for (let i=0;i<30;i++) {
          set.call(input,i===29?'#345678':'#4455'+i.toString(16).padStart(2,'0'))
          input.dispatchEvent(new Event('input',{bubbles:true}))
          await new Promise(resolve=>queueMicrotask(()=>queueMicrotask(resolve)))
        }
        const immediate = draws
        await frame()
        await frame()
        return [immediate,draws,input.value,getComputedStyle(canvas.parentElement).backgroundColor]
      } finally { gl.clear = clear }
    })
    assert.deepEqual(burst,[0,0,'#345678','rgb(52, 86, 120)'])
    assert.equal(await first.locator('.scene-stage').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(17, 24, 39)')
    await color.fill('#11ffaa')
    await slider.press('PageDown')
    const savedLight = await slider.inputValue()
    assert.notEqual(savedLight,'100')
    await lighting.click()
    const rotated = await download(second,'Snapshot')
    await page.reload()
    await second.locator('canvas').waitFor()
    await lighting.click()
    assert.equal(await slider.inputValue(),savedLight)
    assert.equal(await color.inputValue(),'#11ffaa')
    assert.equal(await background.inputValue(),'#345678')
    await lighting.click()
    const restored = await download(second,'Snapshot')
    // Reconstructing a camera basis can change a few rasterized edge pixels.
    const difference = await page.evaluate(async frames => {
      function assertBackground(data) {
        if (data[0]!==52 || data[1]!==86 || data[2]!==120) { throw new Error('PNG missing custom background') }
      }
      const pixels = await Promise.all(frames.map(async bytes => {
        const bitmap = await createImageBitmap(new Blob([bytes],{type:'image/png'}))
        const context = new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d')
        context.drawImage(bitmap,0,0)
        const data = context.getImageData(0,0,bitmap.width,bitmap.height).data
        assertBackground(data)
        bitmap.close()
        return data
      }))
      if (pixels[0].length !== pixels[1].length) { return Infinity }
      return pixels[0].reduce((sum,n,i) => sum + Math.abs(n-pixels[1][i]),0)/pixels[0].length
    },[new Uint8Array(rotated),new Uint8Array(restored)])
    assert(difference < 0.01, 'Arcball orientation must survive reload, difference ' + difference)
    await lighting.click()
    await second.getByRole('button',{name:'Theme',exact:true}).click()
    assert.equal(await background.inputValue(),'#111827')
    await lighting.click()
    const ids = ['part:left','part:right']
    assert.equal(await page.getByRole('button',{name:/^Show (3MF|STL)$/}).count(),0)
    assert.equal(await first.getByText('Save 3MF',{exact:true}).count(),1)
    for (const [index,id] of ids.entries()) {
      const pane = panes.nth(index)
      await pane.getByRole('combobox').selectOption(id)
      await pane.locator('canvas').waitFor()
      if (id) {
        const pending = page.waitForEvent('download')
        await pane.getByRole('button',{name:'Save STL',exact:true}).click()
        const result = await pending
        assert(result.suggestedFilename().endsWith(id.slice(5)+".stl"))
        const bytes = await readFile(await result.path())
        const triangles = bytes.readUInt32LE(80)
        assert.equal(triangles, index === 0 ? 292 : 2308)
        assert.equal(bytes.length,84+50*triangles)
        assert((await download(pane,'Save GLB')).equals(original))
      }
    }
    await page.reload()
    await second.locator('canvas').waitFor()
    assert.deepEqual(await panes.locator('select').evaluateAll(nodes => nodes.map(node => node.value)), ids)
    assert.deepEqual(errors,[])
    console.log(shape,format,'passed shared fetch, offline Save, Arcball, Snapshot, named parts, generated STL and reload')
    await page.close()
  }
} finally {
  await browser.close()
}
