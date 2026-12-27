"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";
import { CopyButton } from "./copy-button";
import { Markdown } from "./markdown";
import type { ChatDocument } from "./transcript";

const extension = (path: string) => /\.([a-z0-9]+)$/i.exec(path)?.[1].toLowerCase() ?? "";
const TYPES: Record<string, string> = { md: "text/markdown", html: "text/html", htm: "text/html", csv: "text/csv", json: "application/json", svg: "image/svg+xml" };

/**
 * A page an agent wrote runs in a frame with an origin of its own: it can't read this app, its cookies
 * or its storage, open windows or leave the frame, and the policy keeps it off the network.
 */
const POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'";

export function sandboxedPage(html: string) {
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="${POLICY}"><meta charset="utf-8">${html.replace(/^\s*<!doctype[^>]*>/i, "")}`;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { row[row.length - 1] += '"'; i++; }
      else if (char === '"') quoted = false;
      else row[row.length - 1] += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") row.push("");
    else if (char === "\n") rows.push([""]);
    else if (char !== "\r") row[row.length - 1] += char;
  }
  return rows.filter((row) => row.some((cell) => cell.trim()));
}

function Preview({ path, content }: { path: string; content: string }) {
  switch (extension(path)) {
    case "md": case "markdown": case "txt": case "":
      return <div className="p-5 md:p-7"><Markdown>{content}</Markdown></div>;
    case "html": case "htm": case "svg":
      return <iframe title={path} srcDoc={sandboxedPage(content)} sandbox="allow-scripts" referrerPolicy="no-referrer" className="size-full border-0 bg-white" />;
    case "csv": {
      const [head = [], ...rows] = parseCsv(content);
      return (
        <div className="p-5">
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead><tr>{head.map((cell, i) => <th key={i} className="bg-muted px-3 py-2 text-left font-medium">{cell}</th>)}</tr></thead>
              <tbody>{rows.map((row, i) => <tr key={i} className="border-t">{row.map((cell, j) => <td key={j} className="px-3 py-2 align-top">{cell}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </div>
      );
    }
    default:
      return null;
  }
}

/** A document beside the chat: read it, see its source, step through versions, copy or download it. */
export function DocumentView({ document: doc, onClose }: { document: ChatDocument; onClose: () => void }) {
  const latest = doc.versions.length - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const [view, setView] = useState("preview");
  const index = Math.min(picked ?? latest, latest);
  const content = doc.versions[index];
  const hasPreview = ["md", "markdown", "txt", "", "html", "htm", "svg", "csv"].includes(extension(doc.path));

  const download = () => {
    const url = URL.createObjectURL(new Blob([content], { type: `${TYPES[extension(doc.path)] ?? "text/plain"};charset=utf-8` }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = doc.path.split("/").pop() || "document.md";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label={doc.path} className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b py-2 pr-2 pl-4">
        <h2 className="mr-auto min-w-0 truncate text-sm font-medium" title={doc.path}>{doc.path}</h2>
        {latest > 0 && (
          <span className="flex items-center text-xs text-muted-foreground">
            <Button variant="ghost" size="icon-xs" aria-label="Earlier version" disabled={index === 0} onClick={() => setPicked(index - 1)}><ChevronLeft /></Button>
            Version {index + 1} of {latest + 1}
            <Button variant="ghost" size="icon-xs" aria-label="Later version" disabled={index === latest} onClick={() => setPicked(index + 1 === latest ? null : index + 1)}><ChevronRight /></Button>
          </span>
        )}
        {hasPreview && (
          <ToggleGroup type="single" size="sm" variant="outline" value={view} onValueChange={(value) => value && setView(value)} aria-label="How to show it">
            <ToggleGroupItem value="preview" className="px-2.5 text-xs">Read</ToggleGroupItem>
            <ToggleGroupItem value="source" className="px-2.5 text-xs">Source</ToggleGroupItem>
          </ToggleGroup>
        )}
        <CopyButton text={content} label="Copy the document" />
        <Button variant="ghost" size="icon-sm" aria-label="Download" title="Download" onClick={download}><Download /></Button>
        <Button variant="ghost" size="icon-sm" aria-label="Close the document" title="Close" onClick={onClose}><X /></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {hasPreview && view === "preview" ? <Preview path={doc.path} content={content} /> : <pre dir="auto" className="p-5 font-mono text-xs whitespace-pre-wrap wrap-anywhere">{content}</pre>}
      </div>
    </section>
  );
}
