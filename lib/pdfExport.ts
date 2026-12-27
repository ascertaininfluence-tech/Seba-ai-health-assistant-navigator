/**
 * Direct client-side A4 PDF generator for AI HEALTH ASSISTANT reports.
 * Renders the self-contained hex-CSS clinical HTML inside an isolated same-origin
 * iframe (avoiding Tailwind v4 oklch parsing errors in html2canvas), captures crisp
 * Bengali & English typography using the browser's native shaping engine, paginates
 * across A4 sheets with margins and page numbers, and downloads a real `.pdf` file
 * without relying on `window.print()` (which sandboxed preview iframes block).
 */

export interface PdfDownloadResult {
  ok: boolean;
  filename: string;
  blobUrl?: string;
  error?: string;
}

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_X_MM = 8;
const MARGIN_TOP_MM = 8;
const MARGIN_BOTTOM_MM = 12;
const RENDER_WIDTH_PX = 794; // ~A4 width at 96 DPI

function triggerBlobDownload(blob: Blob, filename: string): { ok: boolean; blobUrl?: string } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { ok: false };
  }
  try {
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {
        // Ignore cleanup errors
      }
    }, 30000);
    return { ok: true, blobUrl };
  } catch {
    return { ok: false };
  }
}

function waitForFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

export async function downloadHtmlReportAsPdf(
  html: string,
  filename: string
): Promise<PdfDownloadResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { ok: false, filename, error: 'PDF export is only available in the browser.' };
  }

  let iframe: HTMLIFrameElement | null = null;

  try {
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    // Mount isolated same-origin iframe so Tailwind v4 oklch() stylesheets never affect html2canvas
    iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-10000px';
    iframe.style.top = '0';
    iframe.style.width = `${RENDER_WIDTH_PX}px`;
    iframe.style.height = '1200px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.background = '#ffffff';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!frameDoc) {
      throw new Error('Could not initialize isolated PDF render frame.');
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    // Hide interactive toolbar buttons before capturing
    const noPrintEls = frameDoc.querySelectorAll('.no-print, .toolbar');
    noPrintEls.forEach((el) => {
      (el as HTMLElement).style.display = 'none';
    });

    // Normalize page outer margins/padding so A4 canvas looks crisp
    frameDoc.documentElement.style.background = '#ffffff';
    frameDoc.body.style.background = '#ffffff';
    frameDoc.body.style.margin = '0';
    frameDoc.body.style.padding = '0';
    frameDoc.body.style.width = `${RENDER_WIDTH_PX}px`;

    const sheet = frameDoc.querySelector('.sheet, .report-shell, .container') as HTMLElement | null;
    if (sheet) {
      sheet.style.maxWidth = `${RENDER_WIDTH_PX}px`;
      sheet.style.width = `${RENDER_WIDTH_PX}px`;
      sheet.style.margin = '0';
      sheet.style.borderRadius = '0';
      sheet.style.boxShadow = 'none';
      sheet.style.border = 'none';
    }

    if (frameDoc.fonts && frameDoc.fonts.ready) {
      await frameDoc.fonts.ready;
    }
    await waitForFrames();
    await new Promise((resolve) => setTimeout(resolve, 120));

    const contentHeight = Math.max(
      frameDoc.body.scrollHeight,
      frameDoc.documentElement.scrollHeight,
      800
    );
    iframe.style.height = `${contentHeight + 40}px`;
    await waitForFrames();

    const fullCanvas = await html2canvas(frameDoc.body, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      width: RENDER_WIDTH_PX,
      height: contentHeight,
      windowWidth: RENDER_WIDTH_PX,
      windowHeight: contentHeight,
      scrollX: 0,
      scrollY: 0,
      logging: false,
    });

    const printableWidthMm = A4_WIDTH_MM - MARGIN_X_MM * 2;
    const printableHeightMm = A4_HEIGHT_MM - MARGIN_TOP_MM - MARGIN_BOTTOM_MM;

    const pxPerMm = fullCanvas.width / printableWidthMm;
    const pageSliceHeightPx = Math.floor(printableHeightMm * pxPerMm);
    const totalPages = Math.max(1, Math.ceil(fullCanvas.height / pageSliceHeightPx));

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    pdf.setProperties({
      title: 'AI HEALTH ASSISTANT — Clinical Health Report',
      subject: 'Structured Health Data & Clinical Summary',
      creator: "AI HEALTH ASSISTANT (Lorance soft work group & Jobayer's Lab)",
    });

    for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
      if (pageIndex > 0) {
        pdf.addPage();
      }

      const srcY = pageIndex * pageSliceHeightPx;
      const sliceHeightPx = Math.min(pageSliceHeightPx, fullCanvas.height - srcY);
      const sliceHeightMm = sliceHeightPx / pxPerMm;

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = fullCanvas.width;
      pageCanvas.height = sliceHeightPx;
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          fullCanvas,
          0,
          srcY,
          fullCanvas.width,
          sliceHeightPx,
          0,
          0,
          fullCanvas.width,
          sliceHeightPx
        );
      }

      const imgData = pageCanvas.toDataURL('image/jpeg', 0.92);
      pdf.addImage(imgData, 'JPEG', MARGIN_X_MM, MARGIN_TOP_MM, printableWidthMm, sliceHeightMm, undefined, 'FAST');

      // Subtle footer on every page
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        'AI HEALTH ASSISTANT  •  Clinical & Health Summary',
        MARGIN_X_MM,
        A4_HEIGHT_MM - 5
      );
      pdf.text(
        `Page ${pageIndex + 1} of ${totalPages}`,
        A4_WIDTH_MM - MARGIN_X_MM,
        A4_HEIGHT_MM - 5,
        { align: 'right' }
      );
    }

    const pdfBlob = pdf.output('blob');
    const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
    const downloadResult = triggerBlobDownload(pdfBlob, safeName);

    return {
      ok: downloadResult.ok,
      filename: safeName,
      blobUrl: downloadResult.blobUrl,
      error: downloadResult.ok ? undefined : 'Browser blocked automatic PDF download.',
    };
  } catch (err) {
    return {
      ok: false,
      filename,
      error: err instanceof Error ? err.message : 'PDF generation failed.',
    };
  } finally {
    if (iframe && iframe.parentNode) {
      try {
        iframe.parentNode.removeChild(iframe);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
