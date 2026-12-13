import { Fragment, type ReactNode } from 'react';

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-stone-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 text-xs font-mono bg-stone-100 dark:bg-white/[0.08] text-stone-800 dark:text-stone-200 rounded"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function MarkdownMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let orderedItems: string[] = [];
  let codeLines: string[] = [];
  let inCodeBlock = false;

  const flushLists = (keyPrefix: string) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`${keyPrefix}-ul`} className="list-disc list-inside space-y-1.5 my-2">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ul>,
      );
      listItems = [];
    }
    if (orderedItems.length > 0) {
      blocks.push(
        <ol key={`${keyPrefix}-ol`} className="list-decimal list-inside space-y-1.5 my-2">
          {orderedItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ol>,
      );
      orderedItems = [];
    }
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();

    if (line.trimStart().startsWith('```')) {
      flushLists(`pre-${index}`);
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        blocks.push(
          <pre
            key={`code-${index}`}
            dir="ltr"
            className="my-2 p-3 text-xs font-mono bg-[#0b0d10] text-stone-100 border border-white/[0.08] rounded-xl overflow-x-auto"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>,
        );
        inCodeBlock = false;
        codeLines = [];
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      flushLists(`sp-${index}`);
      return;
    }

    if (trimmed.startsWith('### ')) {
      flushLists(`h3-${index}`);
      blocks.push(
        <h4 key={`h3-${index}`} className="text-sm font-semibold text-stone-900 dark:text-white mt-3 mb-1">
          {renderInlineFormatting(trimmed.slice(4))}
        </h4>,
      );
      return;
    }

    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      flushLists(`h2-${index}`);
      const headingText = trimmed.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <h3 key={`h2-${index}`} className="text-base font-semibold text-stone-900 dark:text-white mt-3 mb-1">
          {renderInlineFormatting(headingText)}
        </h3>,
      );
      return;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (orderedItems.length > 0) flushLists(`ol-${index}`);
      listItems.push(trimmed.slice(2));
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.*)$/);
    if (orderedMatch) {
      if (listItems.length > 0) flushLists(`ul-${index}`);
      orderedItems.push(orderedMatch[1]);
      return;
    }

    flushLists(`p-${index}`);
    blocks.push(
      <p key={`p-${index}`} className="leading-relaxed my-1.5">
        {renderInlineFormatting(trimmed)}
      </p>,
    );
  });

  flushLists('end');
  if (inCodeBlock && codeLines.length > 0) {
    blocks.push(
      <pre
        key="code-end"
        dir="ltr"
        className="my-2 p-3 text-xs font-mono bg-[#0b0d10] text-stone-100 border border-white/[0.08] rounded-xl overflow-x-auto"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>,
    );
  }

  return <div className="text-sm text-stone-800 dark:text-stone-200 space-y-1">{blocks}</div>;
}
