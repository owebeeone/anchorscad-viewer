// The Glial record carries identities only. File paths always come from the live index.
export interface Identity { module:string, shape:string, name:string }
export interface Selected extends Identity { revision:string, incarnation:string }
export interface SavedDesk {
  generation: string
  selections: Record<number,Selected>
  ids: number[]
  retired: number[]
  active: number
}

export function identityOf({module, shape, name}:Identity) {
  return JSON.stringify([module,shape,name])
}

export function select(previous: Selected|undefined, item: Identity, uuid:()=>string):Selected {
  if (previous && identityOf(previous) === identityOf(item)) { return previous }
  return {module:item.module, shape:item.shape, name:item.name,
    incarnation:previous?.incarnation ?? uuid(), revision:uuid()}
}

export function retire(before:SavedDesk, id:number, liveIds:number[], active:number):SavedDesk {
  if (id === active || !liveIds.includes(active) || !liveIds.includes(id)) {
    throw Error('Only an inactive desktop can be removed.')
  }
  const ids = liveIds.filter(n => n !== id)
  const selections = {...before.selections}
  delete selections[id]
  return {...before,ids,active,selections,retired:[...new Set([...before.retired,id])]}
}

export function reset(before:SavedDesk, ids:number[], uuid:()=>string):SavedDesk {
  return {...before,generation:uuid(),ids,active:Math.min(...ids),retired:[]}
}
