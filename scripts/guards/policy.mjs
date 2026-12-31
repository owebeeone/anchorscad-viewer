import ts from 'typescript'

const reactHooks = new Set([
  'use', 'useActionState', 'useCallback', 'useContext', 'useDebugValue',
  'useDeferredValue', 'useEffect', 'useEffectEvent', 'useFormState', 'useFormStatus',
  'useId', 'useImperativeHandle', 'useInsertionEffect', 'useLayoutEffect',
  'useMemo', 'useOptimistic', 'useReducer', 'useRef', 'useState',
  'useSyncExternalStore', 'useTransition',
])
const nonText = new Set([
  'checkbox', 'radio', 'range', 'file', 'color', 'button', 'submit', 'reset',
  'hidden', 'image', 'date', 'datetime-local', 'month', 'time', 'week',
])
const fromReact = name => /^react(?:-dom)?(?:\/|$)/.test(name)
const hookName = name => /^use(?:[A-Z]|$)/.test(name)

function literal(node) {
  if (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))) {
    return literal(node.expression)
  }
  if (node && ts.isStringLiteralLike(node)) { return node.text }
  if (node && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = literal(node.left)
    const right = literal(node.right)
    if (left !== undefined && right !== undefined) { return left + right }
  }
}

function editable(node) {
  const tag = node.tagName.getText()
  if (tag !== 'input' && tag !== 'textarea') { return false }
  let readOnly = false
  let type
  for (const attribute of node.attributes.properties) {
    if (ts.isJsxSpreadAttribute(attribute)) {
      readOnly = false
      type = undefined
      continue
    }
    const value = attribute.initializer
    const expression = value && ts.isJsxExpression(value) ? value.expression : value
    if (attribute.name.text === 'readOnly') {
      readOnly = !value || expression?.kind === ts.SyntaxKind.TrueKeyword
    } else if (attribute.name.text === 'type') {
      type = literal(expression)?.toLowerCase()
    }
  }
  return !readOnly && (tag === 'textarea' || !nonText.has(type))
}

// One parser and policy for the independent check and the ESLint rule.
export function inspect(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const findings = []
  const imports = new Set()

  function report(node, api, alternative = 'use GRIP grips, taps and useGrip') {
    const { line, character } = source.getLineAndCharacterOfPosition(node.getStart())
    findings.push({ line: line + 1, column: character + 1, api, alternative })
  }

  function checkModule(node) {
    const specifier = node.moduleSpecifier?.text
    const clause = ts.isImportDeclaration(node) ? node.importClause : node.exportClause
    if (node.isTypeOnly || clause?.isTypeOnly) { return }
    if (!specifier) {
      for (const item of clause?.elements ?? []) {
        const name = item.propertyName ?? item.name
        if (!item.isTypeOnly && reactHooks.has(name.text)) { report(name, name.text) }
      }
      return
    }
    const bindings = ts.isImportDeclaration(node) ? clause?.namedBindings : clause
    const elements = bindings?.elements
    if (elements?.length && elements.every(item => item.isTypeOnly) && !node.importClause?.name) { return }
    imports.add(specifier)
    if (!fromReact(specifier)) { return }
    if (node.importClause?.name) { report(node.importClause.name, specifier + ' default') }
    if ((bindings && !elements) || (ts.isExportDeclaration(node) && !bindings)) {
      report(bindings ?? node, specifier + ' *')
    }
    for (const item of elements ?? []) {
      const original = item.propertyName ?? item.name
      if (!item.isTypeOnly && (original.text === 'default' || hookName(original.text))) {
        report(original, original.text)
      }
    }
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      checkModule(node)
      return
    }
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) ||
        (ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node))) { return }
    if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name) &&
        /^(React|ReactDOM)$/.test(node.initializer?.text)) {
      for (const binding of node.name.elements) {
        const key = binding.propertyName ?? binding.name
        const name = key.text ?? literal(key.expression)
        if (hookName(name) && !reactHooks.has(name)) { report(key, name) }
      }
    }
    if (ts.isPropertyAccessExpression(node) && ts.isMetaProperty(node.expression) &&
        node.expression.keywordToken === ts.SyntaxKind.ImportKeyword && node.name.text === 'glob') {
      report(node, 'import.meta.glob', 'list local viewer imports explicitly so shared files are checked')
    }
    if (ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.text === 'require')) {
      const specifier = literal(node.arguments[0])
      if (specifier) {
        imports.add(specifier)
        if (fromReact(specifier)) { report(node, specifier + ' namespace') }
      }
    }
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      const name = node.moduleReference.expression.text
      if (!node.isTypeOnly) {
        imports.add(name)
        if (fromReact(name)) { report(node, name + ' namespace') }
      }
      return
    }
    if (ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node)) {
      const name = node.name?.text ?? literal(node.argumentExpression)
      const react = /^(React|ReactDOM)$/.test(node.expression.text)
      // Middleware APIs also have a .use method.
      if ((name !== 'use' && reactHooks.has(name)) || (react && (!name || hookName(name)))) {
        report(node.name ?? node.argumentExpression, name ?? node.getText())
      }
      if (node.expression.kind === ts.SyntaxKind.ThisKeyword && name === 'setState') {
        report(node, 'this.setState')
      }
      if (node.expression.kind === ts.SyntaxKind.ThisKeyword && name === 'state' &&
          ts.isBinaryExpression(node.parent) && node.parent.left === node &&
          node.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        report(node, 'this.state')
      }
      visit(node.expression)
      if (node.argumentExpression) { visit(node.argumentExpression) }
      return
    }
    if (ts.isPropertyDeclaration(node) && node.name.getText() === 'state' && node.initializer) {
      report(node, 'state')
    }
    if (ts.isIdentifier(node) && reactHooks.has(node.text)) {
      report(node, node.text)
    }
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && editable(node)) {
      report(node, '<' + node.tagName.text + '>', 'use a buffered GRIP field (GripInput or GripTextarea)')
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { findings, imports }
}
