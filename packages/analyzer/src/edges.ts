import { dirname, join, relative, resolve, sep } from "node:path";
import {
  Node,
  Project,
  SyntaxKind,
  type CallExpression,
  type JsxAttribute,
  type SourceFile,
} from "ts-morph";
import { resolveHref } from "./resolve-href.js";
import type {
  AnalyzedEdge,
  AnalyzedEdgeKind,
  AnalyzedScreen,
} from "./types.js";

const MAX_IMPORT_DEPTH = 4;

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

function lineOf(node: Node): number {
  return node.getStartLineNumber();
}

/** Extract string or simple template from an expression. */
export function extractHrefExpression(node: Node | undefined): string | null {
  if (!node) return null;

  if (Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) {
    return node.getLiteralText();
  }

  if (Node.isTemplateExpression(node)) {
    let out = node.getHead().getLiteralText();
    for (const span of node.getTemplateSpans()) {
      out += ":param";
      out += span.getLiteral().getLiteralText();
    }
    return out;
  }

  if (Node.isJsxExpression(node)) {
    return extractHrefExpression(node.getExpression());
  }

  // new URL("/login", request.url) — first arg
  if (Node.isNewExpression(node)) {
    const expr = node.getExpression();
    if (Node.isIdentifier(expr) && expr.getText() === "URL") {
      const args = node.getArguments();
      return extractHrefExpression(args[0]);
    }
  }

  return null;
}

function getJsxAttrValue(attr: JsxAttribute): Node | undefined {
  const init = attr.getInitializer();
  if (!init) return undefined;
  if (Node.isStringLiteral(init)) return init;
  if (Node.isJsxExpression(init)) return init.getExpression() ?? init;
  return init;
}

type RawEdge = {
  fromRoute: string;
  rawTarget: string;
  discoveryKind: Exclude<AnalyzedEdgeKind, "external" | "unknown">;
  sourceFile: string;
  sourceLine: number;
  label?: string;
};

function collectJsxLinkEdges(
  sourceFile: SourceFile,
  fromRoute: string,
  repoRoot: string,
  out: RawEdge[],
): void {
  const relFile = toPosix(relative(repoRoot, sourceFile.getFilePath()));

  for (const jsx of sourceFile.getDescendantsOfKind(SyntaxKind.JsxOpeningElement)) {
    const tag = jsx.getTagNameNode().getText();
    if (tag !== "Link" && tag !== "a") continue;

    const hrefAttr = jsx.getAttribute("href");
    if (!hrefAttr || !Node.isJsxAttribute(hrefAttr)) continue;

    const raw = extractHrefExpression(getJsxAttrValue(hrefAttr));
    if (!raw) continue;

    let label: string | undefined;
    const parent = jsx.getParent();
    if (Node.isJsxElement(parent)) {
      const text = parent
        .getJsxChildren()
        .map((c) => c.getText())
        .join("")
        .replace(/<[^>]+>/g, "")
        .trim();
      if (text && text.length < 80) label = text;
    }

    out.push({
      fromRoute,
      rawTarget: raw,
      discoveryKind: "link",
      sourceFile: relFile,
      sourceLine: lineOf(hrefAttr),
      label,
    });
  }

  // Self-closing <Link href=... />
  for (const jsx of sourceFile.getDescendantsOfKind(
    SyntaxKind.JsxSelfClosingElement,
  )) {
    const tag = jsx.getTagNameNode().getText();
    if (tag !== "Link" && tag !== "a") continue;
    const hrefAttr = jsx.getAttribute("href");
    if (!hrefAttr || !Node.isJsxAttribute(hrefAttr)) continue;
    const raw = extractHrefExpression(getJsxAttrValue(hrefAttr));
    if (!raw) continue;
    out.push({
      fromRoute,
      rawTarget: raw,
      discoveryKind: "link",
      sourceFile: relFile,
      sourceLine: lineOf(hrefAttr),
    });
  }
}

function isRouterMethod(call: CallExpression): "push" | "replace" | null {
  const expr = call.getExpression();
  if (!Node.isPropertyAccessExpression(expr)) return null;
  const name = expr.getName();
  if (name !== "push" && name !== "replace") return null;
  // router.push / router.replace — accept any receiver ending with router-ish use
  return name;
}

function isRedirectCall(call: CallExpression): boolean {
  const expr = call.getExpression();
  if (Node.isIdentifier(expr)) {
    return expr.getText() === "redirect" || expr.getText() === "permanentRedirect";
  }
  return false;
}

function collectCallEdges(
  sourceFile: SourceFile,
  fromRoute: string,
  repoRoot: string,
  out: RawEdge[],
): void {
  const relFile = toPosix(relative(repoRoot, sourceFile.getFilePath()));

  for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
    const routerMethod = isRouterMethod(call);
    if (routerMethod) {
      const raw = extractHrefExpression(call.getArguments()[0]);
      if (!raw) continue;
      out.push({
        fromRoute,
        rawTarget: raw,
        discoveryKind: "redirect",
        sourceFile: relFile,
        sourceLine: lineOf(call),
        label: `router.${routerMethod}`,
      });
      continue;
    }

    if (isRedirectCall(call)) {
      const raw = extractHrefExpression(call.getArguments()[0]);
      if (!raw) continue;
      out.push({
        fromRoute,
        rawTarget: raw,
        discoveryKind: "redirect",
        sourceFile: relFile,
        sourceLine: lineOf(call),
        label: call.getExpression().getText(),
      });
    }
  }
}

function collectFormEdges(
  sourceFile: SourceFile,
  fromRoute: string,
  repoRoot: string,
  project: Project,
  out: RawEdge[],
): void {
  const relFile = toPosix(relative(repoRoot, sourceFile.getFilePath()));

  const formElements = [
    ...sourceFile.getDescendantsOfKind(SyntaxKind.JsxOpeningElement),
    ...sourceFile.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement),
  ];

  for (const jsx of formElements) {
    const tag = jsx.getTagNameNode().getText();
    if (tag !== "form") continue;
    const actionAttr = jsx.getAttribute("action");
    if (!actionAttr || !Node.isJsxAttribute(actionAttr)) continue;

    const valueNode = getJsxAttrValue(actionAttr);
    const asString = extractHrefExpression(valueNode);
    if (asString) {
      out.push({
        fromRoute,
        rawTarget: asString,
        discoveryKind: "form",
        sourceFile: relFile,
        sourceLine: lineOf(actionAttr),
        label: "form action",
      });
      continue;
    }

    // Server action identifier — find redirects inside the referenced function
    if (valueNode && Node.isIdentifier(valueNode)) {
      const name = valueNode.getText();
      const redirects = findRedirectsInNamedFunction(project, sourceFile, name);
      for (const r of redirects) {
        out.push({
          fromRoute,
          rawTarget: r.target,
          discoveryKind: "form",
          sourceFile: r.sourceFile
            ? toPosix(relative(repoRoot, r.sourceFile))
            : relFile,
          sourceLine: r.line,
          label: `action ${name}`,
        });
      }
    }
  }
}

function findRedirectsInNamedFunction(
  project: Project,
  sourceFile: SourceFile,
  name: string,
): { target: string; line: number; sourceFile: string }[] {
  const results: { target: string; line: number; sourceFile: string }[] = [];

  const tryScan = (sf: SourceFile, fnName: string) => {
    for (const fn of [
      ...sf.getFunctions(),
      ...sf.getVariableDeclarations(),
    ]) {
      let matched = false;
      let body: Node | undefined;

      if (Node.isFunctionDeclaration(fn) && fn.getName() === fnName) {
        matched = true;
        body = fn.getBody();
      } else if (Node.isVariableDeclaration(fn) && fn.getName() === fnName) {
        const init = fn.getInitializer();
        if (
          init &&
          (Node.isArrowFunction(init) || Node.isFunctionExpression(init))
        ) {
          matched = true;
          body = init.getBody();
        }
      }

      if (!matched || !body) continue;

      for (const call of body.getDescendantsOfKind(SyntaxKind.CallExpression)) {
        if (!isRedirectCall(call)) continue;
        const raw = extractHrefExpression(call.getArguments()[0]);
        if (!raw) continue;
        results.push({
          target: raw,
          line: lineOf(call),
          sourceFile: sf.getFilePath(),
        });
      }
    }
  };

  tryScan(sourceFile, name);

  // Follow import of the action name
  for (const decl of sourceFile.getImportDeclarations()) {
    for (const named of decl.getNamedImports()) {
      if (named.getName() !== name && named.getAliasNode()?.getText() !== name) {
        continue;
      }
      const resolved = decl.getModuleSpecifierSourceFile();
      if (resolved) tryScan(resolved, named.getName());
    }
  }

  // Also search all project files for exported function with that name (shallow)
  if (results.length === 0) {
    for (const sf of project.getSourceFiles()) {
      tryScan(sf, name);
      if (results.length > 0) break;
    }
  }

  return results;
}

function collectMiddlewareEdges(
  sourceFile: SourceFile,
  repoRoot: string,
  out: RawEdge[],
): void {
  const relFile = toPosix(relative(repoRoot, sourceFile.getFilePath()));

  for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
    const expr = call.getExpression();

    // NextResponse.redirect(...)
    if (Node.isPropertyAccessExpression(expr) && expr.getName() === "redirect") {
      const raw = extractHrefExpression(call.getArguments()[0]);
      if (raw) {
        out.push({
          fromRoute: "__middleware__",
          rawTarget: raw,
          discoveryKind: "middleware",
          sourceFile: relFile,
          sourceLine: lineOf(call),
          label: "middleware",
        });
      }
      continue;
    }

    if (isRedirectCall(call)) {
      const raw = extractHrefExpression(call.getArguments()[0]);
      if (raw) {
        out.push({
          fromRoute: "__middleware__",
          rawTarget: raw,
          discoveryKind: "middleware",
          sourceFile: relFile,
          sourceLine: lineOf(call),
          label: "middleware",
        });
      }
    }
  }
}

function resolveImportPath(
  fromFile: string,
  specifier: string,
  repoRoot: string,
): string | null {
  if (!specifier.startsWith(".") && !specifier.startsWith("/")) {
    return null; // package import
  }
  if (specifier.includes("node_modules")) return null;

  const base = specifier.startsWith("/")
    ? join(repoRoot, specifier.slice(1))
    : resolve(dirname(fromFile), specifier);

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];

  return candidates[0] ?? null;
}

/**
 * Follow local imports from a page up to MAX_IMPORT_DEPTH.
 * Returns absolute file paths to analyze.
 */
export function collectRelatedFiles(
  project: Project,
  entryAbs: string,
  repoRoot: string,
): string[] {
  const visited = new Set<string>();
  const queue: { file: string; depth: number }[] = [{ file: entryAbs, depth: 0 }];
  const result: string[] = [];

  while (queue.length > 0) {
    const item = queue.shift()!;
    const normalized = resolve(item.file);
    if (visited.has(normalized)) continue;
    visited.add(normalized);

    let sf = project.getSourceFile(normalized);
    if (!sf) {
      // Try adding with extensions
      const tryPaths = [
        normalized,
        `${normalized}.ts`,
        `${normalized}.tsx`,
        `${normalized}.js`,
        `${normalized}.jsx`,
        join(normalized, "index.ts"),
        join(normalized, "index.tsx"),
      ];
      for (const p of tryPaths) {
        sf = project.addSourceFileAtPathIfExists(p) ?? undefined;
        if (sf) break;
      }
    }
    if (!sf) continue;

    result.push(sf.getFilePath());
    if (item.depth >= MAX_IMPORT_DEPTH) continue;

    for (const decl of sf.getImportDeclarations()) {
      const spec = decl.getModuleSpecifierValue();
      if (!spec.startsWith(".")) continue;
      const resolved =
        decl.getModuleSpecifierSourceFile()?.getFilePath() ??
        resolveImportPath(sf.getFilePath(), spec, repoRoot);
      if (!resolved) continue;
      if (resolved.includes(`${sep}node_modules${sep}`)) continue;
      queue.push({ file: resolved, depth: item.depth + 1 });
    }
  }

  return result;
}

function finalizeEdges(
  raw: RawEdge[],
  screens: AnalyzedScreen[],
): AnalyzedEdge[] {
  const edges: AnalyzedEdge[] = [];
  const seen = new Set<string>();

  for (const r of raw) {
    const resolved = resolveHref(r.rawTarget, r.fromRoute, screens);
    let kind: AnalyzedEdgeKind = r.discoveryKind;
    let toRoute: string | null = resolved.routePath;

    if (resolved.kind === "external") {
      kind = "external";
      toRoute = null;
    } else if (resolved.kind === "unknown") {
      kind = "unknown";
      toRoute = null;
    }

    const key = `${r.fromRoute}|${toRoute}|${kind}|${r.sourceFile}|${r.sourceLine}|${r.rawTarget}`;
    if (seen.has(key)) continue;
    seen.add(key);

    edges.push({
      fromRoute: r.fromRoute,
      toRoute,
      kind,
      rawTarget: r.rawTarget,
      sourceFile: r.sourceFile,
      sourceLine: r.sourceLine,
      label: r.label,
    });
  }

  return edges;
}

export type DiscoverEdgesOptions = {
  repoRoot: string;
  screens: AnalyzedScreen[];
  middlewareFile: string | null;
};

/**
 * Discover navigation edges with ts-morph from pages (import depth ≤ 4)
 * plus middleware redirects as global edges.
 */
export function discoverEdges(options: DiscoverEdgesOptions): AnalyzedEdge[] {
  const { repoRoot, screens, middlewareFile } = options;
  const project = new Project({
    skipAddingFilesFromTsConfig: true,
    compilerOptions: {
      allowJs: true,
      jsx: 4, // React
      target: 99,
      module: 99,
      esModuleInterop: true,
      strict: false,
    },
  });

  const raw: RawEdge[] = [];
  const pageScreens = screens.filter(
    (s) => s.kind === "page" || s.kind === "overlay",
  );

  for (const screen of pageScreens) {
    const abs = join(repoRoot, screen.filePath);
    project.addSourceFileAtPathIfExists(abs);
  }

  // Pre-add likely local components by walking from each page
  for (const screen of pageScreens) {
    const abs = join(repoRoot, screen.filePath);
    const files = collectRelatedFiles(project, abs, repoRoot);
    for (const file of files) {
      const sf = project.getSourceFile(file);
      if (!sf) continue;
      collectJsxLinkEdges(sf, screen.routePath, repoRoot, raw);
      collectCallEdges(sf, screen.routePath, repoRoot, raw);
      collectFormEdges(sf, screen.routePath, repoRoot, project, raw);
    }
  }

  if (middlewareFile) {
    const abs = join(repoRoot, middlewareFile);
    const sf =
      project.addSourceFileAtPathIfExists(abs) ??
      project.getSourceFile(abs);
    if (sf) {
      // Ensure synthetic middleware screen exists in resolution set
      collectMiddlewareEdges(sf, repoRoot, raw);
    }
  }

  return finalizeEdges(raw, screens);
}
