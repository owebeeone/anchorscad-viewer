// Run against a local V2 with Runner's combined gallery.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.VIEWER_URL || 'http://127.0.0.1:5279/v2/')
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname))
const browser = await chromium.launch()
try {
  for (const legacy of [false,true]) {
    const page = await browser.newPage({viewport:{width:1600,height:900}})
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(7000)
    // Isolate the two discovery paths without rewriting the gallery on disk.
    await page.route('**/status.json', async route => {
      const data = await (await route.fetch()).json()
      for (const module of data.module_status) {
        for (const shape of module.shape_results ?? []) {
          if (shape.class_name !== 'BoxSideBevels') { continue }
          for (const example of shape.example_results ?? []) {
            delete example.path_html_file
            if (legacy) { delete example.path_json_file }
            else { delete example.png_file }
          }
        }
      }
      await route.fulfill({json:data})
    })
    if (legacy) { await page.route('**/*.paths.json',route=>route.fulfill({status:404})) }
    else { await page.route('**/*.paths.html',route=>route.abort()) }
    await page.route('https://raw.githubusercontent.com/**',route=>route.fulfill({
      body:Array.from({length:100},(_,i)=>'# trace line '+(i+1)).join('\n'),
    }))
    await page.goto(base.href)
    await page.locator('#anchor-about').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('searchbox').fill('BoxSideBevels')
    await page.locator('.gallery-results button').filter({hasText:'bevelled_profile'}).first().click()
    await page.locator('#anchor-open').click()
    await page.getByText('Viewers',{exact:true}).click()
    await page.getByRole('button',{name:'Paths',exact:true}).click()
    const panes = page.locator('.paths-tool:visible')
    const first = panes.first()
    const copy = panes.nth(1)
    await first.getByRole('button',{name:'Next layer'}).click()
    await first.locator('summary').click()
    await first.getByRole('button',{name:'Duplicate right'}).click()
    await copy.getByRole('button',{name:'Next layer'}).click()
    assert.deepEqual(await panes.locator('output').allTextContents(),['Layer 2 / 13','Layer 3 / 13'])
    assert.deepEqual(await panes.locator('[data-marker]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('cy'))),['-3','-16'])
    const boxOf = pane => pane.locator('.paths-drawing>svg').first().getAttribute('viewBox')
    await first.locator('[data-grid] text').first().waitFor()
    const original = await boxOf(first)
    await copy.getByRole('button',{name:'Zoom in'}).click()
    assert.notEqual(await boxOf(copy),original)
    assert.equal(await boxOf(first),original)
    for (const format of ['SVG','PNG']) {
      const pending = page.waitForEvent('download')
      await copy.getByRole('button',{name:'Save '+format}).click()
      const download = await pending
      const data = await readFile(await download.path())
      if (format === 'SVG') {
        assert(data.toString().includes('data-marker'))
        assert(data.toString().includes('data-grid'))
        assert(data.toString().includes(await boxOf(copy)))
      } else {
        assert.equal(data.readUInt32BE(0),0x89504e47)
      }
    }
    await first.getByRole('combobox',{name:'Path',exact:true}).selectOption('path0')
    await first.getByRole('checkbox').click()
    const box = await first.locator('.paths-drawing').boundingBox()
    const previous = await boxOf(first)
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*.65,box.y+box.height*.7,{steps:3})
    await page.mouse.up()
    assert.notEqual(await boxOf(first),previous)
    await first.getByRole('button',{name:/Show source/}).first().click()
    await page.locator('.file-target').filter({hasText:'trace line 81'}).waitFor()
    const source = page.locator('.file-target:visible').first()
    const panel = await source.evaluate(el => el.closest('[role=tabpanel]').id.replace('responsive-body-',''))
    const owner = page.locator('.responsive-group').filter({has:page.locator('[aria-controls="responsive-body-'+panel+'"]')})
    await owner.locator('[title="Close view"]').click()
    await source.waitFor({state:'hidden'})
    assert.equal(await page.locator('.responsive-empty').count(),0)
    assert.equal(await panes.count(),2)
    await page.reload()
    await copy.locator('[data-grid] text').first().waitFor()
    assert.equal(await page.locator('.responsive-empty').count(),0)
    assert.deepEqual(errors,[])
    console.log(legacy ? 'Legacy HTML' : 'JSON only','passed independent Paths, export and source checks')
    await page.close()
  }
} finally {
  await browser.close()
}
