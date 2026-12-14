import React from "react";

interface HelpHighlightTextProps {
  text: string;
  query: string;
}

export function HelpHighlightText({ text, query }: HelpHighlightTextProps) {
  const tokens = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^$()|[\]\\]/g, "\\$&"));

  if (!text || tokens.length === 0) {
    return <>{text}</>;
  }

  const regex = new RegExp(`(${tokens.join("|")})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        tokens.some((t) => new RegExp(`^${t}$`, "i").test(part)) ? (
          <mark
            key={idx}
            className="bg-emerald-100 text-emerald-900 rounded px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}
