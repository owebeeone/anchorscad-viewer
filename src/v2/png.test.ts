import { expect, it, vi } from 'vitest'
import { partToken, PngCache, resolvePart } from './png'

it('binds parts to one viewer, desktop lifetime and selection even after A → B → A', () => {
  const model = { revision: 'A', incarnation: '1', parts: [{id:'left', file:'left.png'}] }
  const token = partToken('a', model, 'left')
  expect(resolvePart('a', model, token)?.file).toBe('left.png')
  expect(resolvePart('b', model, token)).toBeUndefined()
  expect(resolvePart('a', {...model, revision:'A2'}, token)).toBeUndefined()
  expect(resolvePart('a', {...model, incarnation:'2'}, token)).toBeUndefined()
  expect(resolvePart('a', {...model, parts:[{id:'left'}]}, token)).toBeUndefined()
})

it('shares in-flight bytes, pins active views through eviction and isolates gallery generations', async () => {
  const request = vi.fn(async () => new Response(new Uint8Array([0, 255, 17])))
  const cache = new PngCache(3, request)
  const first = cache.acquire('1', 'png')
  const second = cache.acquire('1', 'png')
  const original = await first.bytes
  expect(await second.bytes).toBe(original)
  expect([...new Uint8Array(await original.arrayBuffer())]).toEqual([0, 255, 17])
  first.release()
  const next = cache.acquire('2', 'png')
  expect(await next.bytes).not.toBe(original)
  next.release()
  const third = cache.acquire('1', 'png')
  expect(await third.bytes).toBe(original)
  second.release()
  third.release()
  const idle = cache.acquire('1', 'png')
  expect(await idle.bytes).toBe(original)
  idle.release()
  expect(request).toHaveBeenCalledTimes(2)
  const evicted = cache.acquire('2', 'png')
  await evicted.bytes
  evicted.release()
  expect(request).toHaveBeenCalledTimes(3)
})

it('cancels pending work only after the last view leaves and allows a retry', async () => {
  const request = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    init?.signal?.throwIfAborted()
    return new Response('error', {status: 404})
  })
  const cache = new PngCache(100, request)
  const first = cache.acquire('1', 'a')
  const second = cache.acquire('1', 'a')
  first.release()
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(false)
  second.release()
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
  const retry = cache.acquire('1', 'a')
  await expect(first.bytes).rejects.toThrow('404')
  await expect(retry.bytes).rejects.toThrow('404')
  retry.release()
  expect(request).toHaveBeenCalledTimes(2)
})

it('restores the original bytes for packed files and leaves ordinary files alone', async () => {
  const original = new Uint8Array([0, 255, 1, 0, 123])
  const request = vi.fn(async (url: RequestInfo | URL) => {
    if (url === 'packed.bin') {
      return new Response(new Blob([original]).stream().pipeThrough(new CompressionStream('gzip')))
    }
    return new Response('plain')
  })
  const cache = new PngCache(100, request, new Map([['model.stl', 'packed.bin']]))
  expect(new Uint8Array(await (await cache.acquire('1','model.stl').bytes).arrayBuffer())).toEqual(original)
  expect(await (await cache.acquire('1','other.stl').bytes).text()).toBe('plain')
})
