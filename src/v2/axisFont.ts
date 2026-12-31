/*! Hershey Futural axis glyphs from Hershey-Fonts 2.1.0.
 * The Hershey Fonts were originally created by Dr. A. V. Hershey while working
 * at the U.S. National Bureau of Standards. The format of the font data in
 * this distribution was originally created by James Hurt, Cognition, Inc.
 * Converted to polylines and advance widths for the viewer.
MIT License

Copyright (c) 2020 apshu

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const glyphs:Record<string,[number,number[][][]]> = {
  '0':[20,[[[9,-12],[6,-11],[4,-8],[3,-3],[3,0],[4,5],[6,8],[9,9],[11,9],[14,8],[16,5],[17,0],[17,-3],[16,-8],[14,-11],[11,-12],[9,-12]]]],
  '1':[20,[[[6,-8],[8,-9],[11,-12],[11,9]]]],
  '2':[20,[[[4,-7],[4,-8],[5,-10],[6,-11],[8,-12],[12,-12],[14,-11],[15,-10],[16,-8],[16,-6],[15,-4],[13,-1],[3,9],[17,9]]]],
  '3':[20,[[[5,-12],[16,-12],[10,-4],[13,-4],[15,-3],[16,-2],[17,1],[17,3],[16,6],[14,8],[11,9],[8,9],[5,8],[4,7],[3,5]]]],
  '4':[20,[[[13,-12],[3,2],[18,2]],[[13,-12],[13,9]]]],
  '5':[20,[[[15,-12],[5,-12],[4,-3],[5,-4],[8,-5],[11,-5],[14,-4],[16,-2],[17,1],[17,3],[16,6],[14,8],[11,9],[8,9],[5,8],[4,7],[3,5]]]],
  '6':[20,[[[16,-9],[15,-11],[12,-12],[10,-12],[7,-11],[5,-8],[4,-3],[4,2],[5,6],[7,8],[10,9],[11,9],[14,8],[16,6],[17,3],[17,2],[16,-1],[14,-3],[11,-4],[10,-4],[7,-3],[5,-1],[4,2]]]],
  '7':[20,[[[17,-12],[7,9]],[[3,-12],[17,-12]]]],
  '8':[20,[[[8,-12],[5,-11],[4,-9],[4,-7],[5,-5],[7,-4],[11,-3],[14,-2],[16,0],[17,2],[17,5],[16,7],[15,8],[12,9],[8,9],[5,8],[4,7],[3,5],[3,2],[4,0],[6,-2],[9,-3],[13,-4],[15,-5],[16,-7],[16,-9],[15,-11],[12,-12],[8,-12]]]],
  '9':[20,[[[16,-5],[15,-2],[13,0],[10,1],[9,1],[6,0],[4,-2],[3,-5],[3,-6],[4,-9],[6,-11],[9,-12],[10,-12],[13,-11],[15,-9],[16,-5],[16,0],[15,5],[13,8],[10,9],[8,9],[5,8],[4,6]]]],
  '-':[26,[[[4,0],[22,0]]]],
  '+':[26,[[[13,-9],[13,9]],[[4,0],[22,0]]]],
  '.':[8,[[[4,4],[3,5],[4,6],[5,5],[4,4]]]],
  'e':[18,[[[3,1],[15,1],[15,-1],[14,-3],[13,-4],[11,-5],[8,-5],[6,-4],[4,-2],[3,1],[3,3],[4,6],[6,8],[8,9],[11,9],[13,8],[15,6]]]],
  'X':[20,[[[3,-12],[17,9]],[[17,-12],[3,9]]]],
  'Y':[18,[[[1,-12],[9,-2],[9,9]],[[17,-12],[9,-2]]]],
  'Z':[20,[[[17,-12],[3,9]],[[3,-12],[17,-12]],[[3,9],[17,9]]]],
}

// Futural capitals extend from -12 to +9. Centre the stroke path on the label.
export function axisText(text:string,height:number) {
  const scale = height/21
  const chars = Array.from(text,c=>glyphs[c])
  const width = chars.reduce((sum,[advance])=>sum+advance,0)*scale
  return {width, trace(ctx:Pick<CanvasRenderingContext2D,'beginPath'|'moveTo'|'lineTo'>,x:number,y:number) {
    let left = x-width/2
    ctx.beginPath()
    for (const [advance,strokes] of chars) {
      for (const stroke of strokes) {
        ctx.moveTo(left+scale*stroke[0][0],y+scale*(stroke[0][1]+1.5))
        for (const [u,v] of stroke.slice(1)) {
          ctx.lineTo(left+scale*u,y+scale*(v+1.5))
        }
      }
      left += scale*advance
    }
  }}
}
