import { useViewerModel } from '../gallery'
import { usePlacement } from '../shell/placement'

// Create a dedicated target on the same desktop. A different Paths pane or
// manually positioned Python view must retain its own line and scroll offset.
export function useOpenSource(tabId:string) {
  const {model,presented} = useViewerModel(tabId)
  const {place,canPlace} = usePlacement()
  return (file:string,line:number) => {
    if (!model || !presented) { return }
    const target = () => ({
      sourceFile:file, sourceLine:line, sourceRevision:model.revision,
    })
    if (canPlace(tabId,'right') && place('python',tabId,'right',target)) { return }
    place('python',tabId,'tab',target)
  }
}
