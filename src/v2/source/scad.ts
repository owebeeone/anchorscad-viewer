// Prism language registration for generated OpenSCAD source.
export function scad(prism:{languages:Record<string,unknown>}) {
  prism.languages.scad = {
    comment: {pattern:/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/,greedy:true},
    string: {pattern:/"(?:\\.|[^"\\])*"/,greedy:true},
    keyword: /\b(?:module|function|include|use|if|else|for|intersection_for|let|each|assert|echo)\b/,
    boolean: /\b(?:true|false|undef)\b/,
    variable: /\$\w+/,
    function: /\b[a-zA-Z_]\w*(?=\s*\()/,
    number: /(?:\b\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/,
    operator: /[+*/%=<>!&|?:#~-]/,
  }
}
scad.displayName = 'scad'
