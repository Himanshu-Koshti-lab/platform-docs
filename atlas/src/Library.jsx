import React, { useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import GithubSlugger from "github-slugger";

import { Source, sourcePath, fileHref, codeFiles } from "./Source";
const guides = import.meta.glob(["../../README.md", "../../docs/**/*.md"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const files = {
  ...codeFiles,
  ...Object.fromEntries(
    Object.entries(guides).map(([path, body]) => [path.slice(6), body]),
  ),
};
const repo = "https://github.com/Himanshu-Koshti-lab/platform-docs";
function linkToFile(href, path) {
  if (!href || /^(https?:|mailto:)/i.test(href)) return href;
  const url = new URL(href, "https://atlas.local/" + path);
  if (url.origin !== "https://atlas.local") return undefined;
  const target = decodeURIComponent(url.pathname.slice(1)).replace(/\/$/, "");
  if (Object.hasOwn(files, target)) return fileHref(target) + url.hash;
  const index = (target ? target + "/" : "") + "README.md";
  if (Object.hasOwn(files, index)) return fileHref(index) + url.hash;
  if (Object.keys(files).some((p) => p.startsWith(target + "/")))
    return "#sources?filter=" + encodeURIComponent(target + "/");
  return repo + "/tree/main/" + target + url.hash;
}
function plainText(node) {
  return node.value ?? node.children?.map(plainText).join("") ?? "";
}
function headingIds() {
  return (tree) => {
    const slugger = new GithubSlugger();
    for (const child of tree.children) {
      if (child.type !== "heading") continue;
      child.data = {
        ...child.data,
        hProperties: { id: "source-" + slugger.slug(plainText(child)) },
      };
    }
  };
}
function SourceDoc({ path, anchor }) {
  useEffect(() => {
    if (anchor)
      document
        .getElementById("source-" + decodeURIComponent(anchor))
        ?.scrollIntoView();
  }, [path, anchor]);
  const body = files[path],
    guide = path.endsWith(".md");
  return (
    <>
      <a className="source" href="#sources">
        Browse all source files
      </a>
      <p className="filepath">{path}</p>
      <article className="document">
        {guide ? (
          <Markdown
            remarkPlugins={[remarkGfm, headingIds]}
            components={{
              a: ({ href, children }) => (
                <a href={linkToFile(href, path)}>{children}</a>
              ),
              table: ({ children }) => (
                <div className="tablewrap">
                  <table>{children}</table>
                </div>
              ),
            }}
          >
            {body}
          </Markdown>
        ) : (
          <pre>{body}</pre>
        )}
      </article>
    </>
  );
}
export default function Library({ location }) {
  const [route, anchor] = location.split("#");
  const [routePath, query] = route.split("?");
  const filter = new URLSearchParams(query).get("filter") || "";
  const [search, setSearch] = useState(filter);
  useEffect(() => setSearch(filter), [filter]);
  const path = routePath && sourcePath(routePath);
  if (path && Object.hasOwn(files, path))
    return <SourceDoc path={path} anchor={anchor} />;
  if (path)
    return (
      <>
        <p className="intro">This file is unavailable in the checkout.</p>
        <a className="source" href="#sources">
          Browse all source files
        </a>
      </>
    );
  const matches = Object.keys(files)
    .filter((p) =>
      (p + " " + files[p]).toLowerCase().includes(search.toLowerCase()),
    )
    .sort();
  return (
    <>
      <p className="intro">
        Search the platform guides and the configuration examples they use.
      </p>
      <div className="librarytools">
        <label htmlFor="source-search">Find a file or phrase</label>
        <input
          type="search"
          id="source-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Try pgaas-agent or rollback"
        />
        <span aria-live="polite">{matches.length} files</span>
      </div>
      {["Guides", "Configuration and code"].map((label, i) => {
        const items = matches.filter(
          (p) => p.startsWith("code/") === Boolean(i),
        );
        return (
          items.length > 0 && (
            <section className="filegroup" key={label}>
              <h2>{label}</h2>
              <div className="library">
                {items.map((p) => (
                  <Source key={p} path={p} />
                ))}
              </div>
            </section>
          )
        );
      })}
      {matches.length === 0 && (
        <p>
          No matching files. Try an application name, a platform or a
          configuration key.
        </p>
      )}
    </>
  );
}
