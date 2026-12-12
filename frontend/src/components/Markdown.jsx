import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";

// Renders the LLM's markdown with the app typography. Raw HTML in the text is
// never rendered (react-markdown ignores it), and links always open in a new tab.
const base = {
  a: ({ node, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 hover:opacity-80" />
  ),
  strong: ({ node, ...props }) => <strong {...props} className="font-semibold text-on-surface" />,
  hr: () => <hr className="my-gutter-md border-outline-variant" />,
  // Tables are shown as stacked cards (one per row) at every width. Report tables often hold
  // long text with links in one cell, which is unreadable in narrow columns and on phones.
  table: ({ node, ...props }) => (
    <table
      {...props}
      className="my-gutter-md block w-full text-left [&_tbody]:flex [&_tbody]:flex-col [&_tbody]:gap-gutter-md [&_thead]:hidden [&_tr]:block [&_tr]:rounded-md [&_tr]:border [&_tr]:border-outline-variant [&_tr]:bg-surface-container-low [&_tr]:p-gutter-md"
    />
  ),
  thead: ({ node, ...props }) => <thead {...props} />,
  tbody: ({ node, ...props }) => <tbody {...props} />,
  tr: ({ node, ...props }) => <tr {...props} />,
  th: ({ node, ...props }) => <th {...props} className="font-label text-label-md text-on-surface-variant" />,
  td: ({ node, ...props }) => (
    <td
      {...props}
      className="block font-body text-body-md text-on-surface [overflow-wrap:anywhere] first:mb-1 first:font-mono first:text-mono-sm first:text-primary [&:nth-child(2)]:mb-gutter-sm [&:nth-child(2)]:font-title [&:nth-child(2)]:text-title-md [&:nth-child(2)]:text-on-surface [&:nth-child(n+3)]:leading-relaxed [&:nth-child(n+3)]:text-on-surface-variant [&:nth-child(n+3)]:border-t [&:nth-child(n+3)]:border-outline-variant [&:nth-child(n+3)]:pt-gutter-sm [&_a]:[overflow-wrap:anywhere]"
    />
  ),
  blockquote: ({ node, ...props }) => (
    <blockquote {...props} className="my-gutter-sm border-l-2 border-primary pl-3 italic text-on-surface-variant" />
  ),
  code: ({ node, ...props }) => (
    <code {...props} className="rounded-sm bg-surface-container px-1.5 py-0.5 font-mono text-mono-sm text-on-surface" />
  ),
  pre: ({ node, ...props }) => (
    <pre {...props} className="my-gutter-sm overflow-x-auto rounded-md border border-outline-variant bg-surface-container-low p-gutter-md font-mono text-mono-sm" />
  ),
};

const article = {
  ...base,
  h1: ({ node, ...props }) => (
    <h2 {...props} className="mt-gutter-lg mb-gutter-sm border-b border-outline-variant pb-2 font-headline text-headline-md text-on-surface first:mt-0" />
  ),
  h2: ({ node, ...props }) => (
    <h2 {...props} className="mt-gutter-lg mb-gutter-sm border-b border-outline-variant pb-2 font-headline text-headline-md text-on-surface first:mt-0" />
  ),
  h3: ({ node, ...props }) => <h3 {...props} className="mt-gutter-lg mb-1 font-headline text-headline-sm text-primary" />,
  h4: ({ node, ...props }) => <h4 {...props} className="mt-gutter-md mb-1 font-title text-title-md text-on-surface" />,
  p: ({ node, ...props }) => <p {...props} className="my-gutter-sm font-body text-body-lg text-on-surface text-pretty" />,
  ul: ({ node, ...props }) => <ul {...props} className="my-gutter-sm flex list-disc flex-col gap-gutter-sm pl-5 font-body text-body-lg text-on-surface" />,
  ol: ({ node, ...props }) => <ol {...props} className="my-gutter-sm flex list-decimal flex-col gap-gutter-sm pl-5 font-body text-body-lg text-on-surface" />,
};

const compact = {
  ...base,
  h1: ({ node, ...props }) => <h4 {...props} className="mt-gutter-sm mb-1 font-title text-title-sm text-on-surface" />,
  h2: ({ node, ...props }) => <h4 {...props} className="mt-gutter-sm mb-1 font-title text-title-sm text-on-surface" />,
  h3: ({ node, ...props }) => <h4 {...props} className="mt-gutter-sm mb-1 font-title text-title-sm text-on-surface" />,
  p: ({ node, ...props }) => <p {...props} className="my-1 font-body text-body-sm text-on-surface-variant" />,
  ul: ({ node, ...props }) => <ul {...props} className="my-1 flex list-disc flex-col gap-1 pl-4 font-body text-body-sm text-on-surface-variant" />,
  ol: ({ node, ...props }) => <ol {...props} className="my-1 flex list-decimal flex-col gap-1 pl-4 font-body text-body-sm text-on-surface-variant" />,
};

// Older reports (and some model output) have a bold title line and --- rules at the
// top-level that duplicate the page heading; drop them so the article starts cleanly.
function tidy(text) {
  return text
    .replace(/^\s*(\*\*[^\n]+\*\*|#\s[^\n]+)\s*\n+(\s*---+\s*\n+)?/, "")
    .replace(/\n\s*---+\s*\n/g, "\n\n")
    .replace(/^\s*---+\s*\n/, "");
}

export default function Markdown({ children, variant = "article" }) {
  const text = variant === "article" ? tidy(children) : children;
  return (
    <div className="break-words [&>*:first-child]:mt-0 [&_li]:leading-relaxed [&_li>p]:my-0 [&_li::marker]:text-primary [&_ul_ul]:mt-1">
      {/* rehype-raw lets harmless tags like <br> from the model render; sanitize strips scripts, styles, handlers */}
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]} components={variant === "compact" ? compact : article}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
