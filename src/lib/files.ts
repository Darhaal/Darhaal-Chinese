import { unzipSync, strFromU8 } from 'fflate';

const htmlToText = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style').forEach((e) => e.remove());
  return (doc.body?.innerText || doc.body?.textContent || '').replace(/\n{3,}/g, '\n\n');
};

/** Read text out of TXT, HTML, subtitles, Word (.docx) and EPUB files, all locally. */
export async function readFileText(f: File): Promise<string> {
  const name = f.name.toLowerCase();
  if (name.endsWith('.docx')) {
    const files = unzipSync(new Uint8Array(await f.arrayBuffer()));
    const xml = strFromU8(files['word/document.xml']);
    return xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }
  if (name.endsWith('.epub')) {
    const files = unzipSync(new Uint8Array(await f.arrayBuffer()));
    const names = Object.keys(files).filter((n) => /\.(x?html?)$/i.test(n)).sort();
    return names.map((n) => htmlToText(strFromU8(files[n]))).join('\n\n');
  }
  const buf = new Uint8Array(await f.arrayBuffer());
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('�')) { try { text = new TextDecoder('gb18030').decode(buf); } catch { /* keep utf-8 */ } }
  if (/\.(html?|xhtml)$/.test(name)) return htmlToText(text);
  if (/\.(srt|vtt)$/.test(name)) return text.replace(/^\d+\s*$/gm, '').replace(/^[\d:,.\s->]+$/gm, '').replace(/<[^>]+>/g, '');
  if (name.endsWith('.ass')) return text.split('\n').filter((l) => l.startsWith('Dialogue:')).map((l) => l.split(',').slice(9).join(',').replace(/\{[^}]*\}/g, '').replace(/\\N/g, '\n')).join('\n');
  return text;
}
