import { encode } from "./convert";

async function scenery(jpeg: boolean) {
  const img = new Image();
  img.src = import.meta.env.BASE_URL + "seoul.webp";
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 608;
  canvas.getContext("2d")!.drawImage(img, 0, 0, 1080, 608);
  if (jpeg) return new File([await encode(canvas)], "한강 풍경.jpg", {type:"image/jpeg"});
  return new File([await encode(canvas, "image/png")], "한강 풍경.png", {
    type: "image/png",
  });
}

export async function examples(mode: string) {
  if (mode === "xlsx-to-pdf") {
    const { Workbook } = await import("exceljs");
    const book = new Workbook();
    const table = book.addWorksheet("작업실 예산");
    table.columns = [{ width: 22 }, { width: 18 }, { width: 18 }];
    table.addRows([
      ["항목", "수량", "금액"],
      ["조명", 2, 84000],
      ["선반", 1, 68000],
      ["의자", 1, 112000],
      ["합계", 4, 264000],
    ]);
    table.getColumn(3).numFmt = "#,##0";
    table.getRow(1).eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF267658" },
      };
    });
    return [new File([await book.xlsx.writeBuffer()], "작업실 예산.xlsx")];
  }
  const photo = await scenery(mode==="split" || mode==="merge");
  if (mode === "image" || mode === "photos") return [photo];
  const { PDFDocument, rgb } = await import("pdf-lib");
  async function booklet(offset: number, count: number) {
    const doc = await PDFDocument.create();
    const sky = await doc.embedJpg(await photo.arrayBuffer());
    for (let i = 0; i < count; i++) {
      const page = doc.addPage([595, 842]);
      const n = offset + i;
      page.drawRectangle({
        x: 0,
        y: 0,
        width: 595,
        height: 842,
        color: n % 2 ? rgb(0.94, 0.96, 0.97) : rgb(0.99, 0.94, 0.85),
      });
      page.drawText("MINOPACK    /    SEOUL", {
        x: 46,
        y: 770,
        size: 17,
        color: rgb(0.15, 0.29, 0.34),
      });
      page.drawText(["River", "Summer", "Studio", "Evening"][n], {
        x: 42,
        y: 640,
        size: 84,
        color: rgb(0.1, 0.2, 0.29),
      });
      page.drawImage(sky, { x: 0, y: 212, width: 595, height: 335 });
      page.drawText("0" + (n + 1), {
        x: 46,
        y: 60,
        size: 46,
        color: rgb(0.12, 0.32, 0.38),
      });
    }
    return new File(
      [new Uint8Array(await doc.save())],
      "서울 기록 " + (offset + 1) + ".pdf",
      { type: "application/pdf" },
    );
  }
  return mode === "merge"
    ? [await booklet(0, 2), await booklet(2, 2)]
    : [await booklet(0, 3)];
}
