const { jsPDF } = window.jspdf;

const editor = document.getElementById('editor');
const buttons = document.querySelectorAll('.toolbar button[data-cmd]');
const pdfNameInput = document.getElementById('pdfName');
const sizeSelect = document.getElementById('sizeSelect');
const fontSelect = document.getElementById('fontSelect');

// Función para aplicar estilo a la selección usando span
function applyStyleToSelection(styleObj) {
  const selection = window.getSelection();
  if (!selection.rangeCount) return;

  const range = selection.getRangeAt(0);
  if (range.collapsed) return;

  // Envuelve el texto seleccionado en un span con estilos
  const span = document.createElement('span');
  for (const key in styleObj) {
    span.style[key] = styleObj[key];
  }

  range.surroundContents(span);
  selection.removeAllRanges();
  selection.addRange(range);
}

// Aplicar negrita, cursiva y subrayado
buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    const cmd = btn.dataset.cmd;
    if (cmd === 'bold') applyStyleToSelection({ fontWeight: 'bold' });
    else if (cmd === 'italic') applyStyleToSelection({ fontStyle: 'italic' });
    else if (cmd === 'underline') applyStyleToSelection({ textDecoration: 'underline' });
    else document.execCommand(cmd, false, null); // listas siguen usando execCommand
    updateActiveButtons();
  });
});

// Cambiar fuente
fontSelect.addEventListener('change', () => {
  applyStyleToSelection({ fontFamily: fontSelect.value });
});

// Cambiar tamaño
sizeSelect.addEventListener('change', () => {
  applyStyleToSelection({ fontSize: sizeSelect.value + 'pt' });
});

// Actualizar botones activos (solo visual)
function updateActiveButtons() {
  buttons.forEach(btn => {
    const cmd = btn.dataset.cmd;
    let active = false;
    const selection = window.getSelection();
    if (selection.rangeCount) {
      const parent = selection.getRangeAt(0).commonAncestorContainer.parentNode;
      const style = window.getComputedStyle(parent);
      if (cmd === 'bold' && (style.fontWeight === 'bold' || style.fontWeight === '700')) active = true;
      if (cmd === 'italic' && style.fontStyle === 'italic') active = true;
      if (cmd === 'underline' && style.textDecoration.includes('underline')) active = true;
    }
    if (active) btn.classList.add('active');
    else btn.classList.remove('active');
  });
}

editor.addEventListener('keyup', updateActiveButtons);
editor.addEventListener('mouseup', updateActiveButtons);

// Funciones PDF (igual que antes)
function getNodeStyle(node) {
  const style = window.getComputedStyle(node);
  return {
    bold: style.fontWeight === '700' || style.fontWeight === 'bold',
    italic: style.fontStyle === 'italic',
    underline: style.textDecoration.includes('underline'),
    fontSize: parseFloat(style.fontSize.replace('px', '')),
    fontFamily: style.fontFamily.replace(/['"]/g, "")
  };
}

function drawText(doc, text, x, y, style, maxWidth) {
  let fontStyle = '';
  if (style.bold) fontStyle += 'bold';
  if (style.italic) fontStyle += 'italic';
  if (!fontStyle) fontStyle = 'normal';

  doc.setFont(style.fontFamily, fontStyle);
  doc.setFontSize(style.fontSize);

  const lines = doc.splitTextToSize(text, maxWidth);
  doc.text(lines, x, y);
  return y + lines.length * style.fontSize * 1.2;
}

function processNode(doc, node, x, y, maxWidth) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.textContent.trim()) {
      y = drawText(doc, node.textContent, x, y, getNodeStyle(node.parentNode), maxWidth);
    }
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    if (node.tagName === 'UL' || node.tagName === 'OL') {
      const items = node.querySelectorAll(':scope > li');
      items.forEach((li, index) => {
        const prefix = node.tagName === 'UL' ? '• ' : `${index + 1}. `;
        y = drawText(doc, prefix + li.innerText, x + 20, y, getNodeStyle(li), maxWidth - 20);
      });
    } else {
      node.childNodes.forEach(child => {
        y = processNode(doc, child, x, y, maxWidth);
      });
    }
  }
  return y;
}

function generatePDF() {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth() - 40;
  const pdfName = pdfNameInput.value.trim() || 'Documento.pdf';

  if (!editor.innerText.trim()) {
    alert("Escribe algo antes de generar el PDF.");
    return;
  }

  let y = 30;
  editor.childNodes.forEach(node => {
    y = processNode(doc, node, 20, y, pageWidth);
    if (y > doc.internal.pageSize.getHeight() - 40) {
      doc.addPage();
      y = 30;
    }
  });

  doc.save(pdfName.endsWith('.pdf') ? pdfName : pdfName + '.pdf');
}

document.getElementById('downloadBtn').addEventListener('click', generatePDF);

document.getElementById('shareBtn').addEventListener('click', async () => {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pdfName = pdfNameInput.value.trim() || 'Documento.pdf';
  if (!editor.innerText.trim()) return alert("Escribe algo antes de compartir.");

  let y = 30;
  editor.childNodes.forEach(node => {
    y = processNode(doc, node, 20, y, doc.internal.pageSize.getWidth() - 40);
    if (y > doc.internal.pageSize.getHeight() - 40) {
      doc.addPage();
      y = 30;
    }
  });

  const blob = doc.output('blob');
  const file = new File([blob], pdfName.endsWith('.pdf') ? pdfName : pdfName + '.pdf', { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({
      files: [file],
      title: 'PDF Express',
      text: 'Mira este PDF que acabo de crear'
    });
  } else {
    alert('Compartir no es compatible en este dispositivo. Descarga el PDF primero.');
  }
});
