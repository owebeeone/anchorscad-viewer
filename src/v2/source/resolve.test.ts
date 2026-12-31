import { expect, it } from 'vitest'
import { resolveSource } from './resolve'

const base = 'http://localhost/gallery/v2/'
const repo = {
  repo_name:'group/project', commit_id:'abc1234', file_path_in_repo:'/src/board/button.py',
  service:'github', is_on_origin:true,
}

it('prefers a bundled edit but retains an exact published revision link', () => {
  const bundled = {repo,sourceFile:'output/board/edit.py'}
  expect(resolveSource(bundled, [], '/local/project/src/board/button.py', base)).toMatchObject({
    origin:'Gallery copy', url:'http://localhost/gallery/output/board/edit.py',
    github:'https://github.com/group/project/blob/abc1234/src/board/button.py',
  })
  expect(resolveSource(bundled, [], 'board/button.py', base)?.url).toBe('http://localhost/gallery/output/board/edit.py')
  expect(resolveSource({repo}, [], '', base)?.url).toBe('https://raw.githubusercontent.com/group/project/abc1234/src/board/button.py')
})

it('uses the legacy gallery lookup only for an unpublished source', () => {
  expect(resolveSource({repo:{...repo,is_on_origin:false}}, [], '', base)?.url).toBe('http://localhost/gallery/output/board/button.py')
  expect(resolveSource({repo:{...repo,commit_id:'main'}}, [], '', base)).toBeUndefined()
  expect(resolveSource({sourceFile:'../elsewhere.py'}, [], '', base)).toBeUndefined()
})

it('requires a unique mapping for other source locations', () => {
  const other = {repo:{...repo,file_path_in_repo:'/src/switch/button.py'}}
  const conflicting = {repo:{...other.repo,commit_id:'deaf123'}}
  expect(resolveSource({repo}, [other,other], 'src/switch/button.py', base)?.url).toContain('/src/switch/button.py')
  expect(resolveSource({repo}, [other, conflicting], 'src/switch/button.py', base)).toBeUndefined()
  expect(resolveSource({repo}, [other], 'button.py', base)).toBeUndefined()
})

it('resolves an indexed helper beside its published caller at the recorded commit',()=>{
  const caller = {module:'board.button',repo}
  const helper = {module:'board.profile'}
  const path = 'board/profile.py'
  expect(resolveSource(caller,[helper],path,base)?.url).toBe('https://raw.githubusercontent.com/group/project/abc1234/src/board/profile.py')
  expect(resolveSource(caller,[],path,base)).toBeUndefined()
  expect(resolveSource(caller,[helper],'profile.py',base)).toBeUndefined()
  expect(resolveSource(caller,[{module:'other.profile'}],'other/profile.py',base)).toBeUndefined()
  expect(resolveSource({...caller,sourceFile:'output/button.py'},[helper],path,base)).toBeUndefined()
  expect(resolveSource(caller,[helper,helper],path,base)).toBeUndefined()
})
