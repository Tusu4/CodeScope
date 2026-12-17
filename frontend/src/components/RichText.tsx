import { Fragment, useMemo, type ReactNode } from "react";

// A tiny, safe renderer for the light Markdown a local LLM produces:
// paragraphs, "-" / "1." lists, **bold**, `code`. Everything is rendered as React text (no HTML injection).

type Block =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] };

const LIST_ITEM = /^\s*(?:[-*\u2022]|\d+[.)])\s+(.*)$/;
const ORDERED_ITEM = /^\s*\d+[.)]\s+/;

function parseBlocks(text: string): Block[] {
  return text
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .map((chunk): Block => {
      const lines = chunk.split("\n").filter((line) => line.trim() !== "");
      if (lines.length > 0 && lines.every((line) => LIST_ITEM.test(line))) {
        return {
          kind: "list",
          ordered: ORDERED_ITEM.test(lines[0]),
          items: lines.map((line) => LIST_ITEM.exec(line)?.[1] ?? line),
        };
      }
      return { kind: "paragraph", text: lines.map((line) => line.replace(/^#+\s*/, "")).join(" ") };
    });
}

function renderInline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={index} className="rounded-md bg-brand-50 px-1.5 py-0.5 font-mono text-[13px] text-brand-700">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function RichText({ text }: { text: string }) {
  const blocks = useMemo(() => parseBlocks(text), [text]);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-ink">
      {blocks.map((block, index) => {
        if (block.kind === "paragraph") return <p key={index}>{renderInline(block.text)}</p>;
        const ListTag = block.ordered ? "ol" : "ul";
        return (
          <ListTag
            key={index}
            className={block.ordered ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}
          >
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInline(item)}</li>
            ))}
          </ListTag>
        );
      })}
    </div>
  );
}
