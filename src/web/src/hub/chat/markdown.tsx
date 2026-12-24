"use client";

import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";
import { cn } from "@/shared/lib/utils";
import { CopyButton } from "./copy-button";
import { SyntaxHighlighter } from "./syntax-highlighter";

/** Only $$…$$ is a formula, so that amounts such as $5 to $10 stay as written. */
const MATH: [typeof remarkMath, { singleDollarTextMath: boolean }] = [remarkMath, { singleDollarTextMath: false }];

const COMPONENTS: Components = {
  // A picture's address can carry text from the chat to another site, so pictures are links until someone opens them.
  img: ({ src, alt }) => <a href={typeof src === "string" ? src : undefined} target="_blank" rel="noopener noreferrer">{alt || "Picture"}</a>,
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  table: ({ node: _node, ...props }) => (
    <div className="not-prose my-4 overflow-x-auto rounded-lg border">
      <table className="w-full text-sm [&_td]:border-t [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-start [&_th]:font-medium [&_td[align=right]]:text-right [&_th[align=right]]:text-right" {...props} />
    </div>
  ),
  pre: ({ children }) => <>{children}</>,
  code: ({ node, className, children }) => {
    const code = String(children).replace(/\n$/, "");
    const language = /language-([\w-]+)/.exec(className ?? "")?.[1];
    const isBlock = language || (node?.position && node.position.start.line !== node.position.end.line);
    if (!isBlock) return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] font-normal before:content-none after:content-none">{children}</code>;
    return (
      <div dir="ltr" className="not-prose my-4 overflow-hidden rounded-lg bg-[#0d1b1c] text-sm text-[#e2efec]">
        <div className="flex items-center justify-between border-b border-white/10 py-1 pr-1 pl-4 text-xs">
          <span>{language ?? "text"}</span>
          <CopyButton text={code} className="text-inherit hover:bg-white/10 hover:text-white dark:hover:bg-white/10" />
        </div>
        <SyntaxHighlighter language={language ?? "text"}>{code}</SyntaxHighlighter>
      </div>
    );
  },
};

/** Markdown in the app's colours, used for answers, documents and skill previews. */
export const Markdown = memo(function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div
      dir="auto"
      className={cn(
        "prose max-w-none dark:prose-invert",
        "text-[0.95rem] [--tw-prose-body:var(--foreground)] [--tw-prose-invert-body:var(--foreground)] prose-headings:font-semibold prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg prose-a:text-primary prose-li:my-1 prose-blockquote:font-normal prose-blockquote:not-italic [&_blockquote_p]:before:content-none [&_blockquote_p]:after:content-none [&>:first-child]:mt-0 [&>:last-child]:mb-0",
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm, MATH]} rehypePlugins={[rehypeKatex]} components={COMPONENTS}>
        {children}
      </ReactMarkdown>
    </div>
  );
});
