import React from "react";
// Limit the browser bundle to the handbook and the repository's reference examples.
const examples = import.meta.glob(
  [
    "../../code/**/*.md",
    "../../code/**/*.{js,java,yml,yaml,xml,sql,json,sh,factories}",
    "../../code/**/Dockerfile",
    "../../code/**/.env.example",
  ],
  { query: "?raw", import: "default", eager: true },
);
export const codeFiles = Object.fromEntries(
  Object.entries(examples).map(([path, body]) => [path.slice(6), body]),
);
export function sourcePath(path) {
  return /^(docs\/|code\/|README\.md$)/.test(path) ? path : "docs/" + path;
}
export function fileHref(path) {
  return "#sources/" + sourcePath(path);
}
export function Source({ path }) {
  return (
    <a className="source" href={fileHref(path)}>
      {sourcePath(path)}
    </a>
  );
}
export function Examples({ paths = [] }) {
  if (!paths.length) return null;
  return (
    <div className="examples">
      <h3>Configuration and code</h3>
      {paths.map((path) => (
        <details key={path}>
          <summary>{path}</summary>
          <pre>{codeFiles[path]}</pre>
          <Source path={path} />
        </details>
      ))}
    </div>
  );
}
