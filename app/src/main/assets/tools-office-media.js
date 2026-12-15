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

  // Minimal OOXML DOCX fallback builder (uses JSZip) if external docx CDN is unavailable
  async function buildMinimalDocxFallback(title, paragraphs, tableRows) {
    if (!window.JSZip) throw new Error('Document packer unavailable.');
    const xmlEsc = (s) => String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    let bodyXml = '';
    if (title) {
      bodyXml += `<w:p><w:r><w:rPr><w:b/><w:sz w:val="36"/></w:rPr><w:t>${xmlEsc(title)}</w:t></w:r></w:p>`;
    }
    if (paragraphs) {
      for (const p of paragraphs) {
        const sz = p.heading ? '28' : '22';
        const bold = p.bold || p.heading ? '<w:b/>' : '';
        const italic = p.italic ? '<w:i/>' : '';
        const prefix = p.bullet ? '• ' : '';
        bodyXml += `<w:p><w:r><w:rPr>${bold}${italic}<w:sz w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${xmlEsc(prefix + p.text)}</w:t></w:r></w:p>`;
      }
    }
    if (tableRows && tableRows.length) {
      bodyXml += '<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/><w:insideV w:val="single" w:sz="4" w:color="E2E8F0"/></w:tblBorders></w:tblPr>';
      tableRows.forEach((row, rIdx) => {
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

  // Helper: sanitize text to WinAnsi safe ASCII/Latin1 for PDFLib standard fonts
  function toPdfSafeText(str) {
    return String(str ?? '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2014/g, '--')
      .replace(/\u2013/g, '-')
      .replace(/\u2022/g, '*')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
  }

  // 1. STANDALONE EXCEL / CSV CONVERTERS (Word, PDF, PPT)
  function mountExcelConverterTool(container, targetFormat) {
    let workbook = null;
    let currentRows = [];
    let baseName = 'spreadsheet';

    const labels = {
      docx: { btn: 'Convert & Download Word (.docx)', sub: 'Convert .xlsx, .xls, or .csv tables into a formatted Word (.docx) document.' },
      pdf: { btn: 'Convert & Download PDF (.pdf)', sub: 'Render .xlsx, .xls, or .csv sheets into crisp styled PDF pages.' },
      pptx: { btn: 'Convert & Download PPT (.pptx)', sub: 'Turn .xlsx, .xls, or .csv sheet rows into clean PowerPoint (.pptx) table slides.' }
    };
    const cfg = labels[targetFormat];

    container.innerHTML = `
      <div class="space-y-5">
        <div id="exDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="exInput" type="file" accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" class="hidden" />
          <p class="text-sm font-bold">Tap or drop Excel (.xlsx, .xls) or CSV (.csv)</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">${cfg.sub}</p>
        </div>

        <div id="exWorkspace" class="hidden space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <label for="exSheetSelect" class="text-xs font-bold">Sheet:</label>
              <select id="exSheetSelect" class="app-input px-3 py-1.5 text-xs font-semibold"></select>
            </div>
            <span id="exStats" class="px-3 py-1 rounded-full text-xs font-bold badge-accent"></span>
          </div>

          <div class="overflow-x-auto max-h-80 rounded-xl border" style="border-color: var(--color-border);">
            <table id="exPreviewTable" class="w-full text-left border-collapse text-xs"></table>
          </div>

          <button id="exConvertBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">${cfg.btn}</button>
        </div>
      </div>
    `;

    function loadSheet(sheetName) {
      const sheet = workbook.Sheets[sheetName];
      const rawRows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      currentRows = rawRows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
      const maxCols = currentRows.reduce((m, r) => Math.max(m, r.length), 0);
      currentRows = currentRows.map((r) => {
        const padded = r.map((c) => String(c ?? ''));
        while (padded.length < maxCols) padded.push('');
        return padded;
      });

      container.querySelector('#exStats').textContent = `${currentRows.length} rows × ${maxCols} cols`;
      const table = container.querySelector('#exPreviewTable');
      const previewSlice = currentRows.slice(0, 80);

      if (!previewSlice.length) {
        table.innerHTML = '<tr><td class="p-4 text-center">Empty sheet</td></tr>';
        return;
      }

      table.innerHTML = previewSlice.map((row, rIdx) => {
        const tag = rIdx === 0 ? 'th' : 'td';
        const rowClass = rIdx === 0 ? 'font-bold sticky top-0' : '';
        const bgStyle = rIdx === 0
          ? 'background: color-mix(in srgb, var(--color-primary) 14%, var(--color-surface));'
          : (rIdx % 2 === 0 ? 'background: color-mix(in srgb, var(--color-primary) 4%, transparent);' : '');
        return `<tr class="${rowClass}" style="${bgStyle}">` +
          row.map((cell) => `<${tag} class="px-3 py-2 border-b whitespace-nowrap" style="border-color: var(--color-border);">${escapeHtml(cell)}</${tag}>`).join('') +
          '</tr>';
      }).join('');
    }

    setupDropzone(container.querySelector('#exDrop'), container.querySelector('#exInput'), async (files) => {
      const f = files[0];
      if (!f) return;
      if (!window.XLSX) {
        showToast('Spreadsheet parser is still loading.', 'error');
        return;
      }
      try {
        baseName = f.name.replace(/\.[^.]+$/, '') || 'spreadsheet';
        const buffer = await readFileAsArrayBuffer(f);
        workbook = window.XLSX.read(buffer, { type: 'array' });
        const sheetSel = container.querySelector('#exSheetSelect');
        sheetSel.innerHTML = workbook.SheetNames.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
        loadSheet(workbook.SheetNames[0]);
        container.querySelector('#exWorkspace').classList.remove('hidden');
      } catch (err) {
        showToast(err.message || 'Could not parse spreadsheet.', 'error');
      }
    });

    container.querySelector('#exSheetSelect').addEventListener('change', (e) => {
      if (workbook) loadSheet(e.target.value);
    });

    container.querySelector('#exConvertBtn').addEventListener('click', async () => {
      if (!currentRows.length) return;
      const btn = container.querySelector('#exConvertBtn');
      btn.disabled = true;
      btn.textContent = 'Converting...';

      try {
        if (targetFormat === 'docx') {
          let blob;
          if (window.docx && window.docx.Document) {
            const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, ShadingType } = window.docx;
            const docRows = currentRows.map((row, rIdx) => new TableRow({
              tableHeader: rIdx === 0,
              children: row.map((cellText) => new TableCell({
                shading: rIdx === 0 ? { fill: 'E0E7FF', type: ShadingType.CLEAR } : undefined,
                children: [new Paragraph({
                  children: [new TextRun({ text: String(cellText), bold: rIdx === 0, size: 20 })]
                })]
              }))
            }));
            const doc = new Document({
              sections: [{
                children: [
                  new Paragraph({ children: [new TextRun({ text: baseName, bold: true, size: 32 })] }),
                  new Paragraph({ text: '' }),
                  new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    rows: docRows
                  })
                ]
              }]
            });
            blob = await Packer.toBlob(doc);
          } else {
            blob = await buildMinimalDocxFallback(baseName, [], currentRows);
          }
          downloadBlob(blob, `${baseName}.docx`);
        } else if (targetFormat === 'pdf') {
          if (!window.PDFLib) throw new Error('PDF generator is still loading.');
          const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
          const pdfDoc = await PDFDocument.create();
          const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
          const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

          const colCount = currentRows[0].length || 1;
          const landscape = colCount > 5;
          const pageW = landscape ? 841.89 : 595.28;
          const pageH = landscape ? 595.28 : 841.89;
          const margin = 36;
          const tableW = pageW - margin * 2;
          const colW = tableW / colCount;
          const rowH = 22;

          let page = pdfDoc.addPage([pageW, pageH]);
          let y = pageH - margin;
          page.drawText(toPdfSafeText(baseName), { x: margin, y: y - 14, size: 14, font: boldFont, color: rgb(0.06, 0.09, 0.16) });
          y -= 30;

          for (let r = 0; r < currentRows.length; r++) {
            if (y - rowH < margin) {
              page = pdfDoc.addPage([pageW, pageH]);
              y = pageH - margin;
            }
            const isHeader = r === 0;
            if (isHeader) {
              page.drawRectangle({ x: margin, y: y - rowH, width: tableW, height: rowH, color: rgb(0.31, 0.27, 0.9) });
            } else if (r % 2 === 0) {
              page.drawRectangle({ x: margin, y: y - rowH, width: tableW, height: rowH, color: rgb(0.95, 0.96, 0.98) });
            }

            const row = currentRows[r];
            for (let c = 0; c < colCount; c++) {
              const cellX = margin + c * colW;
              page.drawRectangle({ x: cellX, y: y - rowH, width: colW, height: rowH, borderColor: rgb(0.82, 0.85, 0.9), borderWidth: 0.5 });
              let txt = toPdfSafeText(row[c] ?? '');
              const maxChars = Math.max(4, Math.floor((colW - 8) / 5.2));
              if (txt.length > maxChars) txt = txt.slice(0, maxChars - 1) + '...';
              page.drawText(txt, {
                x: cellX + 4,
                y: y - 15,
                size: 8.5,
                font: isHeader ? boldFont : font,
                color: isHeader ? rgb(1, 1, 1) : rgb(0.1, 0.14, 0.22)
              });
            }
            y -= rowH;
          }

          const pdfBytes = await pdfDoc.save();
          downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `${baseName}.pdf`);
        } else if (targetFormat === 'pptx') {
          if (!window.PptxGenJS) throw new Error('PowerPoint generator library is still loading.');
          const pptx = new window.PptxGenJS();
          pptx.layout = 'LAYOUT_16x9';
          const sheetTitle = container.querySelector('#exSheetSelect').value || baseName;
          const headerRow = currentRows[0];
          const dataRows = currentRows.slice(1);
          const rowsPerSlide = 9;
          const chunks = [];
          if (dataRows.length === 0) {
            chunks.push([]);
          } else {
            for (let i = 0; i < dataRows.length; i += rowsPerSlide) {
              chunks.push(dataRows.slice(i, i + rowsPerSlide));
            }
          }

          chunks.forEach((chunk, idx) => {
            const slide = pptx.addSlide();
            const titleSuffix = chunks.length > 1 ? ` (${idx + 1}/${chunks.length})` : '';
            slide.addText(`${sheetTitle}${titleSuffix}`, {
              x: 0.5, y: 0.3, w: 9.0, h: 0.5,
              fontSize: 20, bold: true, color: '1E293B'
            });

            const tableData = [headerRow, ...chunk].map((row, rIdx) =>
              row.map((cell) => ({
                text: String(cell ?? ''),
                options: {
                  bold: rIdx === 0,
                  fontSize: 10,
                  color: rIdx === 0 ? 'FFFFFF' : '0F172A',
                  fill: { color: rIdx === 0 ? '4F46E5' : (rIdx % 2 === 0 ? 'F1F5F9' : 'FFFFFF') }
                }
              }))
            );

            slide.addTable(tableData, {
              x: 0.5, y: 0.95, w: 9.0,
              border: { type: 'solid', pt: 0.5, color: 'CBD5E1' },
              autoPage: false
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

  registerTool('excel-to-word', (c) => mountExcelConverterTool(c, 'docx'));
  registerTool('excel-to-pdf', (c) => mountExcelConverterTool(c, 'pdf'));
  registerTool('excel-to-ppt', (c) => mountExcelConverterTool(c, 'pptx'));

  // 2. TEXT / RICH NOTES TO WORD & PDF
  registerTool('notes-convert', (container) => {
    container.innerHTML = `
      <div class="space-y-4">
        <div>
          <label for="ncTitle" class="block text-xs font-bold mb-1">Document Title</label>
          <input id="ncTitle" type="text" placeholder="My Notes Document" value="My Notes" class="app-input w-full px-3.5 py-2.5 text-sm font-bold" />
        </div>

        <div class="rounded-xl border overflow-hidden" style="border-color: var(--color-border);">
          <div class="flex flex-wrap items-center gap-1.5 p-2 border-b" style="border-color: var(--color-border); background: color-mix(in srgb, var(--color-primary) 5%, var(--color-surface));">
            <button type="button" data-cmd="bold" class="px-2.5 py-1 rounded-lg border text-xs font-extrabold" style="border-color: var(--color-border);">B</button>
            <button type="button" data-cmd="italic" class="px-2.5 py-1 rounded-lg border text-xs italic font-semibold" style="border-color: var(--color-border);">I</button>
            <button type="button" data-cmd="h2" class="px-2.5 py-1 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">Heading</button>
            <button type="button" data-cmd="insertUnorderedList" class="px-2.5 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">• List</button>
            <button type="button" id="ncClearBtn" class="ml-auto px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-500">Clear</button>
          </div>
          <div id="ncEditor" contenteditable="true" class="rich-editor p-4 text-sm" style="background-color: var(--color-surface);">
            <h2>Meeting &amp; Project Notes</h2>
            <p>Type or paste your text here. Use the toolbar above to format <b>bold</b>, <i>italic</i>, headings, and lists before exporting directly to Word (.docx) or PDF.</p>
            <ul>
              <li>100% private client-side conversion</li>
              <li>Instant download to your device</li>
            </ul>
          </div>
        </div>

        <div class="flex items-center justify-between text-xs" style="color: var(--color-muted);">
          <span id="ncWordCount">0 words • 0 characters</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button id="ncToDocxBtn" type="button" class="btn-primary py-3 text-sm font-bold">Export as Word (.docx)</button>
          <button id="ncToPdfBtn" type="button" class="btn-secondary py-3 text-sm font-bold">Export as PDF (.pdf)</button>
        </div>
      </div>
    `;

    const editor = container.querySelector('#ncEditor');
    const titleInput = container.querySelector('#ncTitle');
    const countEl = container.querySelector('#ncWordCount');

    function updateCounts() {
      const txt = (editor.innerText || '').trim();
      const words = txt ? txt.split(/\s+/).length : 0;
      countEl.textContent = `${words} words • ${txt.length} characters`;
    }

    editor.addEventListener('input', updateCounts);
    updateCounts();

    container.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-cmd');
        editor.focus();
        if (cmd === 'h2') {
          document.execCommand('formatBlock', false, 'H2');
        } else {
          document.execCommand(cmd, false, null);
        }
        updateCounts();
      });
    });

    container.querySelector('#ncClearBtn').addEventListener('click', () => {
      editor.innerHTML = '<p></p>';
      editor.focus();
      updateCounts();
    });

    function parseEditorBlocks() {
      const blocks = [];
      const walk = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const t = node.textContent;
          if (t && t.trim()) blocks.push({ text: t.trim(), heading: false, bullet: false, bold: false, italic: false });
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const tag = node.tagName.toUpperCase();
        if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
          const t = node.innerText.trim();
          if (t) blocks.push({ text: t, heading: true, bullet: false, bold: true, italic: false });
        } else if (tag === 'UL' || tag === 'OL') {
          Array.from(node.children).forEach((li) => {
            const t = li.innerText.trim();
            if (t) blocks.push({ text: t, heading: false, bullet: true, bold: false, italic: false });
          });
        } else if (tag === 'P' || tag === 'DIV') {
          const t = node.innerText.trim();
          if (t) {
            const hasBold = !!node.querySelector('b, strong');
            const hasItalic = !!node.querySelector('i, em');
            blocks.push({ text: t, heading: false, bullet: false, bold: hasBold && node.innerText.length < 120, italic: hasItalic && !hasBold });
          }
        } else {
          Array.from(node.childNodes).forEach(walk);
        }
      };
      Array.from(editor.childNodes).forEach(walk);
      if (!blocks.length && editor.innerText.trim()) {
        editor.innerText.trim().split('\n').forEach((line) => {
          if (line.trim()) blocks.push({ text: line.trim(), heading: false, bullet: false, bold: false, italic: false });
        });
      }
      return blocks;
    }

    container.querySelector('#ncToDocxBtn').addEventListener('click', async () => {
      const title = (titleInput.value || 'Document').trim();
      const blocks = parseEditorBlocks();
      if (!blocks.length) {
        showToast('Enter some text before exporting.', 'info');
        return;
      }
      try {
        let blob;
        if (window.docx && window.docx.Document) {
          const { Document, Packer, Paragraph, TextRun, HeadingLevel } = window.docx;
          const children = [
            new Paragraph({
              heading: HeadingLevel.HEADING_1,
              children: [new TextRun({ text: title, bold: true, size: 36 })]
            }),
            new Paragraph({ text: '' })
          ];
          blocks.forEach((b) => {
            if (b.heading) {
              children.push(new Paragraph({
                heading: HeadingLevel.HEADING_2,
                children: [new TextRun({ text: b.text, bold: true, size: 28 })]
              }));
            } else if (b.bullet) {
              children.push(new Paragraph({
                bullet: { level: 0 },
                children: [new TextRun({ text: b.text, size: 22 })]
              }));
            } else {
              children.push(new Paragraph({
                children: [new TextRun({ text: b.text, bold: b.bold, italic: b.italic, size: 22 })]
              }));
            }
          });
          const doc = new Document({ sections: [{ children }] });
          blob = await Packer.toBlob(doc);
        } else {
          blob = await buildMinimalDocxFallback(title, blocks, null);
        }
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'notes';
        downloadBlob(blob, `${slug}.docx`);
      } catch (err) {
        showToast(err.message || 'Word export failed.', 'error');
      }
    });

    container.querySelector('#ncToPdfBtn').addEventListener('click', async () => {
      const title = (titleInput.value || 'Document').trim();
      const blocks = parseEditorBlocks();
      if (!blocks.length || !window.PDFLib) {
        showToast('Enter some text before exporting.', 'info');
        return;
      }
      try {
        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const pdfDoc = await PDFDocument.create();
        const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

        const pageW = 595.28;
        const pageH = 841.89;
        const margin = 48;
        const maxW = pageW - margin * 2;
        let page = pdfDoc.addPage([pageW, pageH]);
        let y = pageH - margin;

        const wrapLines = (text, font, size, availW) => {
          const words = toPdfSafeText(text).split(/\s+/);
          const lines = [];
          let current = '';
          for (const w of words) {
            const test = current ? `${current} ${w}` : w;
            if (font.widthOfTextAtSize(test, size) <= availW) {
              current = test;
            } else {
              if (current) lines.push(current);
              current = w;
            }
          }
          if (current) lines.push(current);
          return lines;
        };

        page.drawText(toPdfSafeText(title), { x: margin, y: y - 18, size: 20, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
        y -= 38;

        for (const b of blocks) {
          const size = b.heading ? 14 : 11;
          const font = b.heading || b.bold ? fontBold : (b.italic ? fontItalic : fontReg);
          const indent = b.bullet ? 14 : 0;
          const text = b.bullet ? `* ${b.text}` : b.text;
          const lines = wrapLines(text, font, size, maxW - indent);
          const lineHeight = size * 1.45;

          for (const line of lines) {
            if (y - lineHeight < margin) {
              page = pdfDoc.addPage([pageW, pageH]);
              y = pageH - margin;
            }
            page.drawText(line, {
              x: margin + indent,
              y: y - size,
              size,
              font,
              color: b.heading ? rgb(0.15, 0.2, 0.45) : rgb(0.12, 0.16, 0.24)
            });
            y -= lineHeight;
          }
          y -= b.heading ? 6 : 5;
        }

        const pdfBytes = await pdfDoc.save();
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'notes';
        downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `${slug}.pdf`);
      } catch (err) {
        showToast(err.message || 'PDF export failed.', 'error');
      }
    });
  });

  // 3. VIDEO TO MP3 AUDIO EXTRACTOR
  registerTool('video-to-mp3', (container) => {
    let mp3Blob = null;
    let sourceName = 'audio';

    container.innerHTML = `
      <div class="space-y-5">
        <div id="v2mDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="v2mInput" type="file" accept="video/mp4,video/webm,video/quicktime,video/*" class="hidden" />
          <p class="text-sm font-bold">Tap or drop a video file (MP4, WEBM, MOV)</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Decodes audio locally via Web Audio API and encodes to 192kbps Stereo MP3.</p>
        </div>

        <div id="v2mStatusWrap" class="hidden space-y-2 p-4 rounded-xl border" style="border-color: var(--color-border);">
          <div class="flex justify-between text-xs font-bold">
            <span id="v2mStatusText">Decoding audio track...</span>
            <span id="v2mPct">0%</span>
          </div>
          <div class="w-full h-2.5 rounded-full overflow-hidden bg-slate-500/20">
            <div id="v2mBar" class="h-full transition-all duration-150" style="width: 0%; background: var(--color-primary);"></div>
          </div>
        </div>

        <div id="v2mResult" class="hidden space-y-4 p-4 rounded-xl border" style="border-color: var(--color-border);">
          <div class="flex items-center justify-between text-xs font-bold">
            <span id="v2mMeta">192kbps Stereo MP3 Ready</span>
            <span id="v2mSize" class="px-2.5 py-0.5 rounded-full badge-accent"></span>
          </div>
          <audio id="v2mPlayer" controls class="w-full"></audio>
          <button id="v2mDownloadBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">Download MP3 Audio</button>
        </div>
      </div>
    `;

    function floatTo16BitPCM(float32Arr) {
      const out = new Int16Array(float32Arr.length);
      for (let i = 0; i < float32Arr.length; i++) {
        const s = Math.max(-1, Math.min(1, float32Arr[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      return out;
    }

    setupDropzone(container.querySelector('#v2mDrop'), container.querySelector('#v2mInput'), async (files) => {
      const file = files[0];
      if (!file) return;
      if (!window.lamejs || !window.lamejs.Mp3Encoder) {
        showToast('MP3 encoder library is still loading.', 'error');
        return;
      }

      sourceName = file.name.replace(/\.[^.]+$/, '') || 'extracted-audio';
      mp3Blob = null;

      const statusWrap = container.querySelector('#v2mStatusWrap');
      const statusText = container.querySelector('#v2mStatusText');
      const pctText = container.querySelector('#v2mPct');
      const bar = container.querySelector('#v2mBar');
      const resultBox = container.querySelector('#v2mResult');

      resultBox.classList.add('hidden');
      statusWrap.classList.remove('hidden');
      statusText.textContent = `Reading ${file.name}...`;
      pctText.textContent = '5%';
      bar.style.width = '5%';

      let audioCtx = null;
      try {
        const buffer = await readFileAsArrayBuffer(file);
        statusText.textContent = 'Decoding video audio stream...';
        pctText.textContent = '15%';
        bar.style.width = '15%';

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtx();
        const audioBuffer = await audioCtx.decodeAudioData(buffer);

        const sampleRate = audioBuffer.sampleRate;
        const leftFloat = audioBuffer.getChannelData(0);
        const rightFloat = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : leftFloat;

        const leftPcm = floatTo16BitPCM(leftFloat);
        const rightPcm = floatTo16BitPCM(rightFloat);

        const encoder = new window.lamejs.Mp3Encoder(2, sampleRate, 192);
        const blockSize = 1152;
        const mp3Chunks = [];
        const totalSamples = leftPcm.length;

        statusText.textContent = 'Encoding 192kbps Stereo MP3...';

        let offset = 0;
        const processChunk = () => new Promise((resolve) => {
          const step = () => {
            let frames = 0;
            while (offset < totalSamples && frames < 45) {
              const leftSlice = leftPcm.subarray(offset, offset + blockSize);
              const rightSlice = rightPcm.subarray(offset, offset + blockSize);
              const mp3buf = encoder.encodeBuffer(leftSlice, rightSlice);
              if (mp3buf.length > 0) mp3Chunks.push(mp3buf);
              offset += blockSize;
              frames++;
            }
            const pct = Math.min(98, 15 + Math.round((offset / totalSamples) * 83));
            pctText.textContent = `${pct}%`;
            bar.style.width = `${pct}%`;

            if (offset < totalSamples) {
              setTimeout(step, 0);
            } else {
              resolve();
            }
          };
          step();
        });

        await processChunk();
        const endBuf = encoder.flush();
        if (endBuf.length > 0) mp3Chunks.push(endBuf);

        mp3Blob = new Blob(mp3Chunks, { type: 'audio/mp3' });
        const durSec = Math.round(audioBuffer.duration);
        const mins = Math.floor(durSec / 60);
        const secs = String(durSec % 60).padStart(2, '0');

        bar.style.width = '100%';
        pctText.textContent = '100%';
        statusWrap.classList.add('hidden');
        resultBox.classList.remove('hidden');
        container.querySelector('#v2mMeta').textContent = `192kbps Stereo MP3 • ${mins}:${secs} • ${sampleRate} Hz`;
        container.querySelector('#v2mSize').textContent = formatBytes(mp3Blob.size);
        container.querySelector('#v2mPlayer').src = URL.createObjectURL(mp3Blob);
        showToast('MP3 extraction complete!', 'success');
      } catch (err) {
        statusWrap.classList.add('hidden');
        showToast(err.message || 'Could not decode audio from this video.', 'error');
      } finally {
        if (audioCtx && audioCtx.state !== 'closed') {
          audioCtx.close().catch(() => {});
        }
      }
    });

    container.querySelector('#v2mDownloadBtn').addEventListener('click', () => {
      if (!mp3Blob) return;
      downloadBlob(mp3Blob, `${sourceName}.mp3`);
    });
  });
})();
