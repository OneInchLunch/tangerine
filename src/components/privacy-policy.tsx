import { cn } from "@/lib/utils";
import ReactMarkdown, { type Components } from "react-markdown";
import privacyMarkdown from "../../PRIVACY.md?raw";

const components: Components = {
  h1: ({ children }) => (
    <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-3 text-sm font-semibold text-zinc-800 dark:text-zinc-200">{children}</h3>
  ),
  p: ({ children }) => <p className="text-sm leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5 text-sm">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5 text-sm">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-zinc-900 dark:text-zinc-100">{children}</strong>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-orange-700 underline underline-offset-2 hover:text-orange-600 dark:text-orange-300"
    >
      {children}
    </a>
  ),
  hr: () => <hr className="border-zinc-200 dark:border-zinc-800" />,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-zinc-200 px-2 py-1 font-semibold text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-zinc-100 px-2 py-1 align-top dark:border-zinc-900">
      {children}
    </td>
  ),
};

/** Render the canonical PRIVACY.md inside the app. */
export function PrivacyPolicy({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "space-y-3 text-sm text-zinc-600 dark:text-zinc-300 [&>*:first-child]:mt-0",
        className,
      )}
    >
      <ReactMarkdown components={components}>{privacyMarkdown}</ReactMarkdown>
    </div>
  );
}
