import React from 'react';

const BULLET = /^\s*(?:[-*•●▪◦‣–]|\d{1,2}[.)])\s+/;

/** Plain listing text with its paragraphs, line breaks and bullet lists kept. Renders text only, never HTML. */
export const FormattedText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  const blocks: { bullets: boolean; lines: string[] }[] = [];
  let open = false;
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      open = false;
      continue;
    }
    const bullets = BULLET.test(raw);
    const last = blocks[blocks.length - 1];
    if (open && last && last.bullets === bullets) last.lines.push(line);
    else blocks.push({ bullets, lines: [line] });
    open = true;
  }
  return (
    <div className={`space-y-3 break-words ${className}`}>
      {blocks.map((block, i) =>
        block.bullets ? (
          <ul key={i} className="list-disc pl-5 space-y-1">
            {block.lines.map((line, j) => (
              <li key={j}>{line.replace(BULLET, '')}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {block.lines.join('\n')}
          </p>
        )
      )}
    </div>
  );
};
