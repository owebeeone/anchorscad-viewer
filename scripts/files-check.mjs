// Local fixture gallery. All published-source requests are intercepted before the network.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.VIEWER_URL || 'http://127.0.0.1:5279/v2/')
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname))

const commit = 'ab12'.repeat(10)
const source = Array.from({length:120}, (_,i) => 'print("local edit '+(i+1)+'")').join('\n')
const gallery = (name, files, bundled = true) => ({
  module_name:name,
  source_file:bundled ? 'output/'+name+'.py' : undefined,
  source_repo:{repo_name:'group/project',file_path_in_repo:'/src/'+name+'.py',commit_id:commit,service:'github',is_on_origin:true},
  shape_results:[{class_name:name,line_number:80,example_results:[{example_name:'default',...files}]}],
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({viewport:{width:1550,height:930}})
  const errors = []
  page.on('pageerror',error=>{ errors.push(error.message); console.error(error.message) })
  page.setDefaultTimeout(6000)
  const requests = []
  const content = new Map([
    ['Local.py',source],['main.scad','main();'],
    ['out.txt','Runner output'],['error.txt','OpenSCAD failure'],
    ['graph.svg','<svg xmlns="http://www.w3.org/2000/svg" width="123" height="48"><circle cx="12" cy="12" r="8"/></svg>'],
  ])
  // Keep the legacy per-part fixture even when the gallery has only assemblies.
  const index = await (await page.request.get(new URL('../status.json',base).href)).json()
  const shape = index.module_status.flatMap(m => m.shape_results ?? []).find(s => s.class_name === 'BanisterBracket')
  assert(shape, 'Run with the combined gallery containing BanisterBracket')
  const parts = shape.example_results.find(e => e.example_name === 'default').parts_model_files
  const scadFiles = {}
  for (const id of ['left_physical','right_physical','default_physical']) {
    const path = parts?.[id]?.scad_file
    if (!path) {
      scadFiles[id] = id + '.scad'
      content.set(scadFiles[id], '// ' + id + '\n' + 'cube(1);\n'.repeat(100))
      continue
    }
    const res = await page.request.get(new URL('../'+path,base).href)
    assert(res.ok())
    scadFiles[id] = path.split('/').pop()
    content.set(scadFiles[id], await res.text())
  }
  const legacy = gallery('Legacy', {}, false)
  legacy.source_repo.is_on_origin = false
  content.set('Legacy.py','# unpublished')
  let release
  const blocked = new Promise(resolve => { release = resolve })
  let fail = true
  await page.route('**/*',async route => {
    const url = new URL(route.request().url())
    if (url.origin !== base.origin) {
      requests.push(url.href)
      if (url.href !== 'https://raw.githubusercontent.com/group/project/'+commit+'/src/Remote.py') { return route.abort() }
      return fail ? route.fulfill({status:404}) : route.fulfill({contentType:'text/plain',body:source.repeat(110)})
    }
    if (url.pathname.endsWith('/status.json')) {
      return route.fulfill({json:{module_status:[
        {module_name:'BrokenImport',module_load_error:['Import failed','Traceback\n','  detail\n']},
        {module_name:'FailedExamples',shape_results:[{class_name:'Sample',example_results:[
          {example_name:'first',error_str:'Bad geometry'},
          {example_name:'second',error_file_name:'output/error.txt',error_file_size:16},
        ]}]},
        gallery('Local',{}),gallery('Remote',{},false),legacy,gallery('Late',{}),
        gallery('BanisterBracket',{scad_file:'output/main.scad',graph_svg_file:'output/graph.svg',
          output_file_name:'output/out.txt',openscad_err_file:'output/error.txt',
          parts_model_files:Object.fromEntries(Object.entries(scadFiles).map(([id,name])=>[id,{scad_file:'output/'+name}]))}),
      ]}})
    }
    if (url.pathname.includes('/output/')) {
      const name = url.pathname.split('/').pop()
      requests.push(name)
      if (name === 'Late.py') { await blocked }
      return route.fulfill({contentType:'text/plain',body:content.get(name) ?? ''})
    }
    return route.continue()
  })
  const button = (host,name) => host.getByRole('button',{name,exact:true})
  const choose = name => page.locator('.gallery-results button[title="Open here"]').filter({hasText:name}).first().click()
  async function launch(name) {
    await page.locator('#anchor-open').click()
    await page.getByText('Viewers',{exact:true}).click()
    await button(page,name).click()
  }
  async function save(pane, name, expected) {
    const pending = page.waitForEvent('download')
    await button(pane,'Save').click()
    const download = await pending
    assert.equal(download.suggestedFilename(),name)
    assert.equal(await readFile(await download.path(),'utf8'), expected)
  }
  await page.goto(base.href)
  await page.locator('#anchor-about').waitFor()
  await page.keyboard.press('Escape')
  await choose('Local')
  const panes = page.locator('.file-pane:visible')
  const first = panes.first()
  const sibling = panes.nth(1)
  await first.locator('.file-target').waitFor()
  assert.match(await first.locator('.file-target').innerText(),/local edit 80/)
  assert((await first.locator('.file-content').evaluate(node => node.scrollTop)) > 0)
  assert.deepEqual(requests,['Local.py'])
  await save(first,'Local.py',source)
  await launch('Open Python source beside')
  await sibling.locator('.file-target').waitFor()
  await sibling.getByRole('spinbutton').fill('20')
  await button(sibling,'Go').click()
  await sibling.locator('.file-target').filter({hasText:'local edit 20'}).waitFor()
  assert.match(await first.locator('.file-target').innerText(),/local edit 80/)
  assert.match(await sibling.getByRole('link').getAttribute('href'),new RegExp(commit+'/src/Local.py#L20$'))
  assert.deepEqual(requests,['Local.py'])
  await page.getByLabel('Browse module').selectOption('Remote')
  assert.match(await first.locator('.file-target').innerText(),/local edit 80/)
  await page.getByLabel('Browse module').selectOption('')
  await choose('Remote')
  await first.getByRole('alert').waitFor()
  assert(await button(first,'Save').isDisabled())
  assert.equal(await first.locator('.file-content').count(),0)
  fail = false
  await button(first,'Retry').click()
  await first.locator('.file-plain .file-target').waitFor()
  await save(first,'Remote.py',source.repeat(110))
  const pending = page.waitForRequest('**/output/Late.py')
  await choose('Late')
  await pending
  await choose('Legacy')
  await first.getByText('# unpublished', {exact:true}).waitFor()
  release()
  await save(first,'Legacy.py','# unpublished')
  assert.equal(await first.getByRole('link').count(),0)
  console.log('Bundled edits, independent lines, exact GitHub revision, failure and retry passed')
  await choose('BanisterBracket')
  await launch('Generated SCAD')
  assert.equal(await button(page,'Show OpenSCAD log').count(),0)
  const scad = page.locator('.file-pane[aria-label^="Generated SCAD"]:visible')
  const left = scadFiles.left_physical, right = scadFiles.right_physical
  const original = content.get(left)
  async function select(pane,id) {
    await pane.getByLabel('Part').selectOption(id)
    await pane.locator('header strong').filter({hasText:scadFiles[id]}).waitFor()
    await pane.locator('.file-content pre').waitFor()
    assert.equal(await pane.locator('.file-content pre').textContent(),content.get(scadFiles[id]))
  }
  await select(scad.first(),'left_physical')
  await launch('Open Generated SCAD beside')
  await select(scad.nth(1),'right_physical')
  content.set(left,'replacement();')
  await save(scad.first(),left,original)
  await save(scad.nth(1),right,content.get(right))
  const scroll = scad.nth(1).locator('.file-content')
  await scroll.evaluate(node => { node.scrollTop = 250 })
  await select(scad.first(),'default_physical')
  assert.equal(await scroll.evaluate(node=>node.scrollTop),250)
  assert.equal(requests.filter(path=>path===left).length,1)
  assert.equal(requests.filter(path=>path===right).length,1)
  for (const [name,file] of [['Runner log','out.txt'],['Graph','graph.svg']]) {
    await launch(name)
    const pane = page.locator('.file-pane[aria-label^="'+name+'"]:visible')
    await save(pane,file,content.get(file))
  }
  await page.locator('#anchor-open').click()
  await button(page,'Errors (3)').click()
  const sidebar = page.locator('.gallery-browser[aria-label="Errors"]')
  assert.equal(await sidebar.locator('button').count(),2)
  assert(!/Traceback|Bad geometry/.test(await sidebar.innerText()))
  await sidebar.getByText('BrokenImport').click()
  const report = page.locator('.file-pane[aria-label="Error report BrokenImport"]')
  assert.equal(await report.locator('pre').textContent(),'Import failed\nTraceback\n  detail\n')
  await save(report,'BrokenImport.err.txt','BrokenImport · Module load\n\nImport failed\nTraceback\n  detail\n')
  await sidebar.getByText('FailedExamples').click()
  const secondReport = page.locator('.file-pane[aria-label="Error report FailedExamples"]')
  await secondReport.getByText('Bad geometry').waitFor()
  await secondReport.getByLabel('Failure').selectOption('Sample · second')
  await secondReport.locator('pre').filter({hasText:'OpenSCAD failure'}).waitFor()
  await sidebar.getByText('BrokenImport').click()
  await report.locator('pre').waitFor()
  assert.equal(await report.count(),1)
  assert.deepEqual(errors,[])
  console.log('Independent SCAD parts and original saves, single-stream logs and graph passed')
} finally { await browser.close() }
