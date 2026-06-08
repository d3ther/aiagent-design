import PDFDocument from "pdfkit";

const ACCENT = "#6A30C9";
const TEXT = "#1a1a2e";
const MUTED = "#555566";

export function buildPdf(markdownText: string, documentTitle: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 60, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Cover header
    doc
      .fillColor(ACCENT)
      .fontSize(22)
      .font("Helvetica-Bold")
      .text("Design Research Plan", { align: "left" });

    doc
      .fillColor(TEXT)
      .fontSize(13)
      .font("Helvetica")
      .text(documentTitle, { align: "left" })
      .moveDown(0.4);

    doc
      .fillColor(MUTED)
      .fontSize(9)
      .text(`Generated on ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" })}`)
      .moveDown(1.2);

    doc.moveTo(60, doc.y).lineTo(535, doc.y).strokeColor(ACCENT).lineWidth(1).stroke().moveDown(1);

    // Render lines
    const lines = markdownText.split("\n");
    for (const raw of lines) {
      const line = raw.trimEnd();

      if (line.startsWith("# ")) {
        doc.moveDown(0.6)
          .fillColor(ACCENT).fontSize(16).font("Helvetica-Bold")
          .text(line.slice(2).trim())
          .moveDown(0.3);
      } else if (line.startsWith("## ")) {
        doc.moveDown(0.5)
          .fillColor(ACCENT).fontSize(13).font("Helvetica-Bold")
          .text(line.slice(3).trim())
          .moveDown(0.2);
      } else if (line.startsWith("### ")) {
        doc.moveDown(0.3)
          .fillColor(TEXT).fontSize(11).font("Helvetica-Bold")
          .text(line.slice(4).trim())
          .moveDown(0.1);
      } else if (line.startsWith("- ") || line.startsWith("* ")) {
        doc.fillColor(TEXT).fontSize(10).font("Helvetica")
          .text(`• ${line.slice(2).trim()}`, { indent: 16 });
      } else if (/^\d+\.\s/.test(line)) {
        doc.fillColor(TEXT).fontSize(10).font("Helvetica")
          .text(line.trim(), { indent: 16 });
      } else if (line.startsWith("**") && line.endsWith("**")) {
        doc.fillColor(TEXT).fontSize(10).font("Helvetica-Bold")
          .text(line.slice(2, -2).trim());
      } else if (line.trim() === "" || line.trim() === "---") {
        doc.moveDown(0.4);
      } else {
        doc.fillColor(TEXT).fontSize(10).font("Helvetica")
          .text(line.trim(), { lineGap: 2 });
      }
    }

    doc.end();
  });
}
