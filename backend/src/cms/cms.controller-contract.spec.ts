import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { cmsFirstTwentyPermissions } from "../roles/baseline-permissions";

type Route = { method: string; path: string; permissions: string[]; guarded: boolean; public: boolean; file: string };

function listControllers(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return listControllers(file);
    return entry.name.endsWith(".controller.ts") ? [file] : [];
  });
}

function decoratorsOf(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function callName(decorator: ts.Decorator): string | undefined {
  return ts.isCallExpression(decorator.expression) ? decorator.expression.expression.getText() : undefined;
}

function argsOf(decorator: ts.Decorator): string[] {
  if (!ts.isCallExpression(decorator.expression)) return [];
  const first = decorator.expression.arguments[0];
  if (!first) return [];
  if (ts.isStringLiteral(first)) return [first.text];
  if (ts.isArrayLiteralExpression(first)) return first.elements.filter(ts.isStringLiteral).map((value) => value.text);
  return [];
}

function discoverRoutes(): Route[] {
  const root = path.resolve(process.cwd(), "src/cms");
  const routes: Route[] = [];
  for (const file of listControllers(root)) {
    const text = readFileSync(file, "utf8");
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    function visit(node: ts.Node): void {
      if (!ts.isClassDeclaration(node)) return ts.forEachChild(node, visit);
      const classDecorators = decoratorsOf(node);
      const controller = classDecorators.find((decorator) => callName(decorator) === "Controller");
      const prefix = controller ? (argsOf(controller)[0] ?? "") : "";
      const guarded = classDecorators.some(
        (decorator) =>
          callName(decorator) === "UseGuards" &&
          ts.isCallExpression(decorator.expression) &&
          decorator.expression.arguments.some((argument) => argument.getText() === "Auth0Guard") &&
          decorator.expression.arguments.some((argument) => argument.getText() === "AuthorizationGuard"),
      );
      for (const member of node.members) {
        if (!ts.isMethodDeclaration(member)) continue;
        const decorators = decoratorsOf(member);
        for (const routeDecorator of decorators) {
          const method = callName(routeDecorator);
          if (!method || !["Get", "Post", "Put", "Patch", "Delete"].includes(method)) continue;
          const paths = argsOf(routeDecorator);
          const permissions = decorators.flatMap((decorator) => (callName(decorator) === "RequirePermissions" ? argsOf(decorator) : []));
          for (const routePath of paths.length ? paths : [""]) {
            const fullPath = [prefix, routePath].filter(Boolean).join("/").replace(/\/+/g, "/");
            routes.push({ method, path: fullPath, permissions, guarded, public: !prefix.startsWith("admin/"), file: path.basename(file) });
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return routes;
}

describe("Module 3 API controller contract", () => {
  const routes = discoverRoutes();

  test("discovers the complete admin and public CMS route set without duplicate method/path pairs", () => {
    expect(routes.length).toBeGreaterThan(50);
    const keys = routes.map((route) => `${route.method} ${route.path}`);
    assert.equal(
      new Set(keys).size,
      keys.length,
      `duplicate CMS routes: ${keys.filter((key, index) => keys.indexOf(key) !== index).join(", ")}`,
    );
    expect(routes.some((route) => route.path === "public/content" && route.method === "Get")).toBe(true);
  });

  test("protects every CMS admin route with both guards and a registered CMS permission", () => {
    const registered = new Set<string>(cmsFirstTwentyPermissions);
    const adminRoutes = routes.filter((route) => route.path.startsWith("admin/"));
    expect(adminRoutes.length).toBeGreaterThan(40);
    const unprotected = adminRoutes.filter((route) => !route.guarded || route.permissions.length === 0);
    assert.deepEqual(
      unprotected.map((route) => `${route.method} ${route.path}`),
      [],
    );
    const unknown = adminRoutes.flatMap((route) =>
      route.permissions.filter((permission) => !registered.has(permission)).map((permission) => ({ route, permission })),
    );
    assert.deepEqual(unknown, []);
  });

  test("keeps public delivery routes outside administrative authentication guards", () => {
    const publicRoutes = routes.filter((route) => route.path.startsWith("public/"));
    expect(publicRoutes.length).toBeGreaterThanOrEqual(4);
    assert.deepEqual(
      publicRoutes.filter((route) => route.guarded || route.permissions.length > 0),
      [],
    );
  });
});
