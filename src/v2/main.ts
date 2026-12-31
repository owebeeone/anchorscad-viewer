async function start() {
  await import('./stores')
  if (import.meta.env.DEV && import.meta.env.MODE === 'anchorscad-debug') {
    await import('./debug/assistanceMount')
  }
  const {boot} = await import('./shell/boot')
  boot(document.getElementById('root')!)
}

void start().catch((error:unknown) => {
  console.error(error)
  const root = document.getElementById('root')!
  root.textContent = 'The AnchorSCAD desktop could not start. '
  const retry = document.createElement('button')
  retry.textContent = 'Reload'
  retry.onclick = () => location.reload()
  root.append(retry)
})
