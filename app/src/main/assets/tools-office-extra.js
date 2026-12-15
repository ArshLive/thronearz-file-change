(() => {
  const {
    registerTool,
    showToast,
    formatBytes,
    escapeHtml,
    setupDropzone,
    downloadBlob,
    readFileAsArrayBuffer
  } = window.AppCore;

  function toPdfSafeText(str) {
    return String(str ?? '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2014/g, '--')
      .replace(/\u2013/g, '-')
      .replace(/\u2022/g, '*')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
  }

  function wrapPdfLines(text, font, size, maxWidth) {
    const words = toPdfSafeText(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(test, size) <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  async function buildMinimalDocxFallback(title, paragraphs, tables) {
    if (!window.JSZip) throw new Error('Document packer unavailable.');
    const xmlEsc = (s) => String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    let bodyXml = '';
    if (title) {
      bodyXml += `<w:p><w:r><w:rPr><w:b/><w:sz w:val="36"/></w:rPr><w:t>${xmlEsc(title)}</w:t></w:r></w:p>`;
    }
    for (const p of paragraphs || []) {
      const sz = p.heading ? '28' : '22';
      const bold = p.bold || p.heading ? '<w:b/>' : '';
      const prefix = p.bullet ? '• ' : '';
      bodyXml += `<w:p><w:r><w:rPr>${bold}<w:sz w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${xmlEsc(prefix + p.text)}</w:t></w:r></w:p>`;
    }
    for (const rows of tables || []) {
      if (!rows.length) continue;
      bodyXml += '<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/><w:insideV w:val="single" w:sz="4" w:color="E2E8F0"/></w:tblBorders></w:tblPr>';
      rows.forEach((row, rIdx) => {
        bodyXml += '<w:tr>';
        row.forEach((cell) => {
          const bold = rIdx === 0 ? '<w:b/>' : '';
          bodyXml += `<w:tc><w:p><w:r><w:rPr>${bold}<w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${xmlEsc(cell)}</w:t></w:r></w:p></w:tc>`;
        });
        bodyXml += '</w:tr>';
      });
      bodyXml += '</w:tbl>';
    }

    const zip = new window.JSZip();
    zip.file('[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>');
    zip.folder('_rels').file('.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>');
    zip.folder('word').file('document.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      bodyXml +
      '<w:sectPr/></w:body></w:document>');
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  // =========================================================================
  // 1. STANDALONE WORD (.docx) CONVERTERS (PDF, Excel, PPT)
  // =========================================================================
  function mountWordConverterTool(container, targetFormat) {
    let parsedBlocks = [];
    let baseName = 'document';

    const labels = {
      pdf: { btn: 'Convert & Download PDF (.pdf)', sub: 'Parses .docx via mammoth.js and renders clean multi-page PDF documents.' },
      xlsx: { btn: 'Convert & Download Excel (.xlsx)', sub: 'Extracts tables and structured sections from .docx into an Excel workbook.' },
      pptx: { btn: 'Convert & Download PPT (.pptx)', sub: 'Splits .docx headings, sections, and tables into presentation slides.' }
    };
    const cfg = labels[targetFormat];

    container.innerHTML = `
      <div class="space-y-5">
        <div id="wcDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="wcInput" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" class="hidden" />
          <p class="text-sm font-bold">Tap or drop a Word document (.docx)</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">${cfg.sub}</p>
        </div>

        <div id="wcWorkspace" class="hidden space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border" style="border-color: var(--color-border);">
            <span id="wcFileMeta" class="text-xs font-bold"></span>
            <span id="wcStatsBadge" class="px-3 py-1 rounded-full text-xs font-bold badge-accent"></span>
          </div>

          <div id="wcPreview" class="p-4 rounded-xl border max-h-72 overflow-y-auto text-xs space-y-2 leading-relaxed" style="border-color: var(--color-border); background-color: var(--color-bg);"></div>

          <button id="wcConvertBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">${cfg.btn}</button>
        </div>
      </div>
    `;

    function parseMammothHtml(html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const blocks = [];

      const walk = (node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const tag = node.tagName.toUpperCase();

        if (/^H[1-6]$/.test(tag)) {
          const text = node.textContent.trim();
          if (text) blocks.push({ type: 'heading', level: Number(tag[1]), text });
        } else if (tag === 'P') {
          const text = node.textContent.trim();
          if (text) blocks.push({ type: 'paragraph', text });
        } else if (tag === 'UL' || tag === 'OL') {
          Array.from(node.querySelectorAll(':scope > li')).forEach((li) => {
            const text = li.textContent.trim();
            if (text) blocks.push({ type: 'bullet', text });
          });
        } else if (tag === 'TABLE') {
          const rows = Array.from(node.querySelectorAll('tr')).map((tr) =>
            Array.from(tr.querySelectorAll('th, td')).map((cell) => cell.textContent.trim())
          ).filter((r) => r.length > 0);
          if (rows.length) {
            const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
            const normalized = rows.map((r) => {
              const copy = [...r];
              while (copy.length < maxCols) copy.push('');
              return copy;
            });
            blocks.push({ type: 'table', rows: normalized });
          }
        } else {
          Array.from(node.children).forEach(walk);
        }
      };

      Array.from(doc.body.children).forEach(walk);
      return blocks;
    }

    setupDropzone(container.querySelector('#wcDrop'), container.querySelector('#wcInput'), async (files) => {
      const file = files[0];
      if (!file) return;
      if (!window.mammoth) {
        showToast('Word parser library is still loading.', 'error');
        return;
      }

      try {
        baseName = file.name.replace(/\.docx$/i, '') || 'word-document';
        const buffer = await readFileAsArrayBuffer(file);
        const result = await window.mammoth.convertToHtml({ arrayBuffer: buffer });
        parsedBlocks = parseMammothHtml(result.value || '');

        if (!parsedBlocks.length) {
          const raw = await window.mammoth.extractRawText({ arrayBuffer: buffer });
          (raw.value || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
            parsedBlocks.push({ type: 'paragraph', text: l });
          });
        }

        const headingCount = parsedBlocks.filter((b) => b.type === 'heading').length;
        const tableCount = parsedBlocks.filter((b) => b.type === 'table').length;
        const paraCount = parsedBlocks.filter((b) => b.type === 'paragraph' || b.type === 'bullet').length;

        container.querySelector('#wcFileMeta').textContent = `${file.name} (${formatBytes(file.size)})`;
        container.querySelector('#wcStatsBadge').textContent = `${headingCount} Headings • ${paraCount} Blocks • ${tableCount} Tables`;

        const previewEl = container.querySelector('#wcPreview');
        previewEl.innerHTML = parsedBlocks.slice(0, 40).map((b) => {
          if (b.type === 'heading') return `<h4 class="text-sm font-extrabold pt-1">${escapeHtml(b.text)}</h4>`;
          if (b.type === 'bullet') return `<p class="pl-3">• ${escapeHtml(b.text)}</p>`;
          if (b.type === 'table') {
            return `<div class="overflow-x-auto my-2"><table class="border-collapse text-[11px] w-full">` +
              b.rows.slice(0, 10).map((r, ri) =>
                `<tr>${r.map((c) => `<td class="border px-2 py-1 ${ri === 0 ? 'font-bold' : ''}" style="border-color: var(--color-border);">${escapeHtml(c)}</td>`).join('')}</tr>`
              ).join('') +
              `</table></div>`;
          }
          return `<p>${escapeHtml(b.text)}</p>`;
        }).join('') || '<p>No readable text found in document.</p>';

        container.querySelector('#wcWorkspace').classList.remove('hidden');
      } catch (err) {
        showToast(err.message || 'Could not parse .docx file.', 'error');
      }
    });

    container.querySelector('#wcConvertBtn').addEventListener('click', async () => {
      if (!parsedBlocks.length) return;
      const btn = container.querySelector('#wcConvertBtn');
      btn.disabled = true;
      btn.textContent = 'Converting...';

      try {
        if (targetFormat === 'pdf') {
          if (!window.PDFLib) throw new Error('PDF generator is still loading.');
          const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
          const pdfDoc = await PDFDocument.create();
          const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
          const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

          const pageW = 595.28;
          const pageH = 841.89;
          const margin = 44;
          const maxW = pageW - margin * 2;
          let page = pdfDoc.addPage([pageW, pageH]);
          let y = pageH - margin;

          for (const b of parsedBlocks) {
            if (b.type === 'table') {
              const colCount = b.rows[0]?.length || 1;
              const colW = maxW / colCount;
              const rowH = 20;
              for (let r = 0; r < b.rows.length; r++) {
                if (y - rowH < margin) {
                  page = pdfDoc.addPage([pageW, pageH]);
                  y = pageH - margin;
                }
                if (r === 0) {
                  page.drawRectangle({ x: margin, y: y - rowH, width: maxW, height: rowH, color: rgb(0.22, 0.35, 0.85) });
                } else if (r % 2 === 0) {
                  page.drawRectangle({ x: margin, y: y - rowH, width: maxW, height: rowH, color: rgb(0.95, 0.96, 0.99) });
                }
                b.rows[r].forEach((cell, c) => {
                  const cx = margin + c * colW;
                  page.drawRectangle({ x: cx, y: y - rowH, width: colW, height: rowH, borderColor: rgb(0.82, 0.85, 0.9), borderWidth: 0.5 });
                  let txt = toPdfSafeText(cell);
                  const maxChars = Math.max(4, Math.floor((colW - 6) / 5));
                  if (txt.length > maxChars) txt = txt.slice(0, maxChars - 1) + '...';
                  page.drawText(txt, {
                    x: cx + 3,
                    y: y - 13,
                    size: 8.5,
                    font: r === 0 ? fontBold : fontReg,
                    color: r === 0 ? rgb(1, 1, 1) : rgb(0.1, 0.14, 0.22)
                  });
                });
                y -= rowH;
              }
              y -= 8;
              continue;
            }

            const size = b.type === 'heading' ? (b.level <= 1 ? 16 : 13) : 10.5;
            const font = b.type === 'heading' ? fontBold : fontReg;
            const indent = b.type === 'bullet' ? 14 : 0;
            const text = b.type === 'bullet' ? `* ${b.text}` : b.text;
            const lines = wrapPdfLines(text, font, size, maxW - indent);
            const lh = size * 1.45;

            for (const line of lines) {
              if (y - lh < margin) {
                page = pdfDoc.addPage([pageW, pageH]);
                y = pageH - margin;
              }
              page.drawText(line, {
                x: margin + indent,
                y: y - size,
                size,
                font,
                color: b.type === 'heading' ? rgb(0.12, 0.18, 0.42) : rgb(0.12, 0.16, 0.24)
              });
              y -= lh;
            }
            y -= b.type === 'heading' ? 6 : 4;
          }

          const bytes = await pdfDoc.save();
          downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${baseName}.pdf`);
        } else if (targetFormat === 'xlsx') {
          if (!window.XLSX) throw new Error('Excel exporter not ready.');
          const wb = window.XLSX.utils.book_new();
          const tables = parsedBlocks.filter((b) => b.type === 'table');

          tables.forEach((tbl, idx) => {
            const ws = window.XLSX.utils.aoa_to_sheet(tbl.rows);
            window.XLSX.utils.book_append_sheet(wb, ws, `Table_${idx + 1}`.slice(0, 31));
          });

          const textRows = [['Section / Heading', 'Type', 'Content']];
          let currentSection = baseName;
          parsedBlocks.forEach((b) => {
            if (b.type === 'heading') {
              currentSection = b.text;
              textRows.push([currentSection, `H${b.level || 1}`, b.text]);
            } else if (b.type === 'paragraph' || b.type === 'bullet') {
              textRows.push([currentSection, b.type === 'bullet' ? 'List Item' : 'Paragraph', b.text]);
            }
          });
          const textSheet = window.XLSX.utils.aoa_to_sheet(textRows);
          window.XLSX.utils.book_append_sheet(wb, textSheet, 'Document_Content');

          const outArray = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          downloadBlob(
            new Blob([outArray], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
            `${baseName}.xlsx`
          );
        } else if (targetFormat === 'pptx') {
          if (!window.PptxGenJS) throw new Error('PowerPoint generator not ready.');
          const pptx = new window.PptxGenJS();
          pptx.layout = 'LAYOUT_16x9';

          const sections = [];
          let current = { title: baseName, items: [], tables: [] };

          parsedBlocks.forEach((b) => {
            if (b.type === 'heading') {
              if (current.items.length || current.tables.length) {
                sections.push(current);
              }
              current = { title: b.text, items: [], tables: [] };
            } else if (b.type === 'table') {
              current.tables.push(b.rows);
            } else {
              current.items.push(b.text);
            }
          });
          if (current.items.length || current.tables.length || !sections.length) {
            sections.push(current);
          }

          sections.forEach((sec) => {
            const itemChunks = [];
            if (!sec.items.length) itemChunks.push([]);
            for (let i = 0; i < sec.items.length; i += 6) {
              itemChunks.push(sec.items.slice(i, i + 6));
            }

            itemChunks.forEach((chunk, idx) => {
              const slide = pptx.addSlide();
              slide.addText(sec.title + (itemChunks.length > 1 ? ` (${idx + 1}/${itemChunks.length})` : ''), {
                x: 0.6, y: 0.4, w: 8.8, h: 0.6,
                fontSize: 22, bold: true, color: '1E293B'
              });
              if (chunk.length) {
                slide.addText(
                  chunk.map((line) => ({ text: line, options: { bullet: true, breakLine: true } })),
                  { x: 0.6, y: 1.2, w: 8.8, h: 3.9, fontSize: 14, color: '334155', valign: 'top' }
                );
              }
            });

            sec.tables.forEach((rows) => {
              const slide = pptx.addSlide();
              slide.addText(`${sec.title} — Table`, {
                x: 0.6, y: 0.35, w: 8.8, h: 0.5,
                fontSize: 18, bold: true, color: '1E293B'
              });
              const tblData = rows.slice(0, 10).map((row, ri) =>
                row.map((cell) => ({
                  text: String(cell ?? ''),
                  options: {
                    bold: ri === 0,
                    fontSize: 10,
                    color: ri === 0 ? 'FFFFFF' : '0F172A',
                    fill: { color: ri === 0 ? '2563EB' : (ri % 2 === 0 ? 'F1F5F9' : 'FFFFFF') }
                  }
                }))
              );
              slide.addTable(tblData, {
                x: 0.6, y: 1.0, w: 8.8,
                border: { type: 'solid', pt: 0.5, color: 'CBD5E1' }
              });
            });
          });

          const blob = await pptx.write({ outputType: 'blob' });
          downloadBlob(blob, `${baseName}.pptx`);
        }
      } catch (err) {
        showToast(err.message || 'Conversion failed.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = cfg.btn;
      }
    });
  }

  registerTool('word-to-pdf', (c) => mountWordConverterTool(c, 'pdf'));
  registerTool('word-to-excel', (c) => mountWordConverterTool(c, 'xlsx'));
  registerTool('word-to-ppt', (c) => mountWordConverterTool(c, 'pptx'));

  // =========================================================================
  // 2. STANDALONE POWERPOINT (.pptx) CONVERTERS (PDF, Word, Excel)
  // =========================================================================
  function mountPptConverterTool(container, targetFormat) {
    let slidesData = [];
    let baseName = 'presentation';

    const labels = {
      pdf: { btn: 'Convert & Download PDF (.pdf)', sub: 'Parses slide XML directly in your browser and exports landscape PDF pages.' },
      docx: { btn: 'Convert & Download Word (.docx)', sub: 'Extracts slide titles, bullet lists, and tables into a structured Word document.' },
      xlsx: { btn: 'Convert & Download Excel (.xlsx)', sub: 'Exports slide numbers, titles, lines, and tables into an Excel workbook.' }
    };
    const cfg = labels[targetFormat];

    container.innerHTML = `
      <div class="space-y-5">
        <div id="ppDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="ppInput" type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" class="hidden" />
          <p class="text-sm font-bold">Tap or drop a PowerPoint file (.pptx)</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">${cfg.sub}</p>
        </div>

        <div id="ppWorkspace" class="hidden space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border" style="border-color: var(--color-border);">
            <span id="ppMeta" class="text-xs font-bold"></span>
            <span id="ppSlideBadge" class="px-3 py-1 rounded-full text-xs font-bold badge-accent"></span>
          </div>

          <div id="ppPreviewList" class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1"></div>

          <button id="ppConvertBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">${cfg.btn}</button>
        </div>
      </div>
    `;

    function getElementsByLocalName(root, localName) {
      const results = [];
      const walk = (el) => {
        if (!el || el.nodeType !== 1) return;
        if (el.localName === localName) results.push(el);
        for (let i = 0; i < el.children.length; i++) walk(el.children[i]);
      };
      walk(root);
      return results;
    }

    function extractSlideContent(xmlText, slideNum) {
      const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
      let title = '';
      const lines = [];
      const tables = [];

      const shapes = getElementsByLocalName(xmlDoc.documentElement, 'sp');
      shapes.forEach((sp) => {
        const phList = getElementsByLocalName(sp, 'ph');
        const phType = phList[0]?.getAttribute('type') || '';
        const isTitleShape = phType === 'title' || phType === 'ctrTitle';

        const paras = getElementsByLocalName(sp, 'p');
        paras.forEach((p) => {
          const runs = getElementsByLocalName(p, 't');
          const text = runs.map((t) => t.textContent || '').join('').trim();
          if (!text) return;
          if (isTitleShape && !title) {
            title = text;
          } else {
            lines.push(text);
          }
        });
      });

      const tblNodes = getElementsByLocalName(xmlDoc.documentElement, 'tbl');
      tblNodes.forEach((tbl) => {
        const rows = getElementsByLocalName(tbl, 'tr').map((tr) =>
          getElementsByLocalName(tr, 'tc').map((tc) =>
            getElementsByLocalName(tc, 't').map((t) => t.textContent || '').join(' ').trim()
          )
        ).filter((r) => r.length > 0);
        if (rows.length) tables.push(rows);
      });

      if (!title && lines.length) {
        title = lines.shift();
      }
      if (!title) {
        title = `Slide ${slideNum}`;
      }

      return { slideNum, title, lines, tables };
    }

    setupDropzone(container.querySelector('#ppDrop'), container.querySelector('#ppInput'), async (files) => {
      const file = files[0];
      if (!file) return;
      if (!window.JSZip) {
        showToast('ZIP/XML parser is still loading.', 'error');
        return;
      }

      try {
        baseName = file.name.replace(/\.pptx$/i, '') || 'presentation';
        const buffer = await readFileAsArrayBuffer(file);
        const zip = await window.JSZip.loadAsync(buffer);

        const slideEntries = Object.keys(zip.files)
          .map((path) => {
            const match = path.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
            return match ? { path, num: Number(match[1]) } : null;
          })
          .filter(Boolean)
          .sort((a, b) => a.num - b.num);

        if (!slideEntries.length) {
          showToast('No slides found inside this .pptx file.', 'error');
          return;
        }

        slidesData = [];
        for (let i = 0; i < slideEntries.length; i++) {
          const xmlText = await zip.files[slideEntries[i].path].async('string');
          slidesData.push(extractSlideContent(xmlText, i + 1));
        }

        container.querySelector('#ppMeta').textContent = `${file.name} (${formatBytes(file.size)})`;
        container.querySelector('#ppSlideBadge').textContent = `${slidesData.length} Slides Extracted`;

        container.querySelector('#ppPreviewList').innerHTML = slidesData.map((s) => `
          <div class="app-surface p-3.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold badge-accent">Slide ${s.slideNum}</span>
              ${s.tables.length ? `<span class="text-[10px] font-semibold" style="color: var(--color-muted);">${s.tables.length} table(s)</span>` : ''}
            </div>
            <h4 class="text-xs font-extrabold">${escapeHtml(s.title)}</h4>
            <ul class="text-[11px] space-y-0.5 list-disc pl-4" style="color: var(--color-muted);">
              ${s.lines.slice(0, 4).map((l) => `<li>${escapeHtml(l)}</li>`).join('') || '<li>(Visual / title slide)</li>'}
            </ul>
          </div>
        `).join('');

        container.querySelector('#ppWorkspace').classList.remove('hidden');
      } catch (err) {
        showToast(err.message || 'Could not parse .pptx presentation.', 'error');
      }
    });

    container.querySelector('#ppConvertBtn').addEventListener('click', async () => {
      if (!slidesData.length) return;
      const btn = container.querySelector('#ppConvertBtn');
      btn.disabled = true;
      btn.textContent = 'Converting...';

      try {
        if (targetFormat === 'pdf') {
          if (!window.PDFLib) throw new Error('PDF generator is still loading.');
          const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
          const pdfDoc = await PDFDocument.create();
          const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
          const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

          const pageW = 841.89;
          const pageH = 595.28;
          const margin = 48;
          const maxW = pageW - margin * 2;

          for (const s of slidesData) {
            let page = pdfDoc.addPage([pageW, pageH]);
            page.drawRectangle({ x: 0, y: pageH - 76, width: pageW, height: 76, color: rgb(0.31, 0.27, 0.9) });
            page.drawText(`SLIDE ${s.slideNum}`, { x: margin, y: pageH - 26, size: 10, font: fontBold, color: rgb(0.78, 0.84, 1) });
            page.drawText(toPdfSafeText(s.title).slice(0, 80), { x: margin, y: pageH - 54, size: 20, font: fontBold, color: rgb(1, 1, 1) });

            let y = pageH - 105;
            for (const line of s.lines) {
              const wrapped = wrapPdfLines(`* ${line}`, fontReg, 13, maxW);
              for (const wl of wrapped) {
                if (y - 20 < margin) {
                  page = pdfDoc.addPage([pageW, pageH]);
                  y = pageH - margin;
                }
                page.drawText(wl, { x: margin, y, size: 13, font: fontReg, color: rgb(0.12, 0.16, 0.24) });
                y -= 21;
              }
              y -= 4;
            }

            for (const tbl of s.tables) {
              const colCount = tbl[0]?.length || 1;
              const colW = maxW / colCount;
              const rowH = 22;
              for (let r = 0; r < tbl.length; r++) {
                if (y - rowH < margin) {
                  page = pdfDoc.addPage([pageW, pageH]);
                  y = pageH - margin;
                }
                if (r === 0) page.drawRectangle({ x: margin, y: y - rowH, width: maxW, height: rowH, color: rgb(0.92, 0.94, 0.99) });
                tbl[r].forEach((cell, c) => {
                  const cx = margin + c * colW;
                  page.drawRectangle({ x: cx, y: y - rowH, width: colW, height: rowH, borderColor: rgb(0.8, 0.84, 0.9), borderWidth: 0.5 });
                  page.drawText(toPdfSafeText(cell).slice(0, Math.max(4, Math.floor((colW - 8) / 5.5))), {
                    x: cx + 4, y: y - 15, size: 9, font: r === 0 ? fontBold : fontReg, color: rgb(0.1, 0.14, 0.22)
                  });
                });
                y -= rowH;
              }
              y -= 10;
            }
          }

          const bytes = await pdfDoc.save();
          downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${baseName}.pdf`);
        } else if (targetFormat === 'docx') {
          let blob;
          if (window.docx && window.docx.Document) {
            const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } = window.docx;
            const children = [
              new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: baseName, bold: true, size: 36 })] })
            ];

            slidesData.forEach((s) => {
              children.push(new Paragraph({ text: '' }));
              children.push(new Paragraph({
                heading: HeadingLevel.HEADING_2,
                children: [new TextRun({ text: `Slide ${s.slideNum}: ${s.title}`, bold: true, size: 28 })]
              }));
              s.lines.forEach((line) => {
                children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: line, size: 22 })] }));
              });
              s.tables.forEach((tbl) => {
                children.push(new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: tbl.map((row, ri) => new TableRow({
                    children: row.map((cell) => new TableCell({
                      children: [new Paragraph({ children: [new TextRun({ text: cell, bold: ri === 0, size: 20 })] })]
                    }))
                  }))
                }));
              });
            });

            const doc = new Document({ sections: [{ children }] });
            blob = await Packer.toBlob(doc);
          } else {
            const paras = [];
            const allTables = [];
            slidesData.forEach((s) => {
              paras.push({ heading: true, text: `Slide ${s.slideNum}: ${s.title}` });
              s.lines.forEach((l) => paras.push({ bullet: true, text: l }));
              s.tables.forEach((t) => allTables.push(t));
            });
            blob = await buildMinimalDocxFallback(baseName, paras, allTables);
          }

          downloadBlob(blob, `${baseName}.docx`);
        } else if (targetFormat === 'xlsx') {
          if (!window.XLSX) throw new Error('Excel exporter not ready.');
          const wb = window.XLSX.utils.book_new();
          const overviewRows = [['Slide #', 'Slide Title', 'Extracted Content']];
          const detailedRows = [['Slide #', 'Slide Title', 'Line #', 'Text']];

          slidesData.forEach((s) => {
            overviewRows.push([s.slideNum, s.title, s.lines.join('\n')]);
            if (!s.lines.length) {
              detailedRows.push([s.slideNum, s.title, 0, '']);
            } else {
              s.lines.forEach((line, idx) => detailedRows.push([s.slideNum, s.title, idx + 1, line]));
            }
          });

          window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(overviewRows), 'Slides_Overview');
          window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(detailedRows), 'Slide_Lines');

          let tableIdx = 1;
          slidesData.forEach((s) => {
            s.tables.forEach((tbl) => {
              window.XLSX.utils.book_append_sheet(
                wb,
                window.XLSX.utils.aoa_to_sheet(tbl),
                `S${s.slideNum}_Table${tableIdx++}`.slice(0, 31)
              );
            });
          });

          const outArray = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          downloadBlob(
            new Blob([outArray], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
            `${baseName}.xlsx`
          );
        }
      } catch (err) {
        showToast(err.message || 'Conversion failed.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = cfg.btn;
      }
    });
  }

  registerTool('ppt-to-pdf', (c) => mountPptConverterTool(c, 'pdf'));
  registerTool('ppt-to-word', (c) => mountPptConverterTool(c, 'docx'));
  registerTool('ppt-to-excel', (c) => mountPptConverterTool(c, 'xlsx'));
})();
