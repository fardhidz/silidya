import { Fragment, type ReactNode } from "react";

/** Renderer markdown minimal & aman (tanpa dangerouslySetInnerHTML): paragraf, daftar, tabel, **tebal**, *miring*, [tautan](https). */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={`${key}b${i}`}>{inline(m[1], `${key}b${i}`)}</strong>);
    else if (m[2] !== undefined) out.push(<em key={`${key}i${i}`}>{m[2]}</em>);
    else out.push(<a key={`${key}a${i}`} className="link" href={m[4]} target="_blank" rel="noopener noreferrer">{m[3]}</a>);
    last = m.index + m[0].length; i++;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const isRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const isSep = (l: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export default function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0, k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (isRow(line) && i + 1 < lines.length && isSep(lines[i + 1])) {
      const head = cells(line); i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isRow(lines[i])) rows.push(cells(lines[i++]));
      blocks.push(
        <div className="md__tableWrap" key={k++}>
          <table className="md__table">
            <thead><tr>{head.map((h, c) => <th key={c}>{inline(h, `h${k}${c}`)}</th>)}</tr></thead>
            <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci}>{inline(c, `c${k}${ri}${ci}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>);
      continue;
    }
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line), num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || num) {
      const ordered = !!num, items: string[] = [];
      const rx = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*•]\s+(.*)$/;
      while (i < lines.length) { const mm = rx.exec(lines[i]); if (!mm) break; items.push(mm[1]); i++; }
      const li = items.map((t, n) => <li key={n}>{inline(t, `l${k}${n}`)}</li>);
      blocks.push(ordered ? <ol key={k++}>{li}</ol> : <ul key={k++}>{li}</ul>);
      continue;
    }
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    if (h) { blocks.push(<p key={k++}><strong>{inline(h[1], `t${k}`)}</strong></p>); i++; continue; }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !isRow(lines[i]) && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i]) && !/^#{1,4}\s/.test(lines[i])) para.push(lines[i++]);
    blocks.push(<p key={k++}>{para.map((p, n) => <Fragment key={n}>{n > 0 && <br />}{inline(p, `p${k}${n}`)}</Fragment>)}</p>);
  }
  return <div className="md">{blocks}</div>;
}
