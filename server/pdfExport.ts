import { Request, Response } from "express";
import { getDb } from "./db";
import { schedules, courses, teachers, classrooms } from "../drizzle/schema";
import { eq, and, isNull, sql } from "drizzle-orm";
import { sdk } from "./_core/sdk";

const DAYS = ["", "週一", "週二", "週三", "週四", "週五", "週六", "週日"];

function generateTimetableHtml(rows: any[], branch: string, semester: string): string {
  // Build time slots
  const allTimes = new Set<string>();
  rows.forEach(r => { allTimes.add(r.startTime); });
  const sortedTimes = Array.from(allTimes).sort();

  // Group by day + time
  const grid = new Map<string, any[]>();
  rows.forEach(r => {
    const key = `${r.dayOfWeek}-${r.startTime}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key)!.push(r);
  });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif; padding: 15px; background: #fff; }
  h1 { text-align: center; font-size: 20px; margin-bottom: 4px; color: #1a365d; }
  .subtitle { text-align: center; font-size: 11px; color: #666; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 9px; }
  th { background: #1a365d; color: #fff; padding: 6px 3px; text-align: center; font-weight: 600; font-size: 10px; }
  td { border: 1px solid #ddd; padding: 3px; vertical-align: top; min-width: 85px; height: 50px; }
  .time-cell { background: #f7fafc; font-weight: 600; text-align: center; width: 55px; min-width: 55px; font-size: 10px; }
  .course-block { background: #ebf8ff; border-radius: 3px; padding: 2px 4px; margin-bottom: 1px; border-left: 2px solid #3182ce; }
  .course-name { font-weight: 600; font-size: 9px; color: #2d3748; }
  .course-info { font-size: 8px; color: #718096; }
  .footer { text-align: center; margin-top: 12px; font-size: 9px; color: #999; }
  @page { size: A4 landscape; margin: 10mm; }
</style>
</head>
<body>
<h1>📅 ${branch}分校 課表</h1>
<p class="subtitle">學期：${semester} ｜ 列印時間：${new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}</p>
<table>
<thead>
<tr>
  <th>時段</th>
  ${[1,2,3,4,5,6,7].map(d => `<th>${DAYS[d]}</th>`).join("")}
</tr>
</thead>
<tbody>
${sortedTimes.map(time => `<tr>
  <td class="time-cell">${time}</td>
  ${[1,2,3,4,5,6,7].map(day => {
    const items = grid.get(`${day}-${time}`) || [];
    return `<td>${items.map(item => `<div class="course-block">
      <div class="course-name">${item.courseName}</div>
      <div class="course-info">${item.teacherName} · ${item.classroomName}</div>
      <div class="course-info">${item.startTime}-${item.endTime}</div>
    </div>`).join("")}</td>`;
  }).join("")}
</tr>`).join("")}
</tbody>
</table>
<div class="footer">排課系統 · 程優文化教育科技 · 自動生成</div>
</body>
</html>`;
}

export async function handleTimetablePdf(req: Request, res: Response) {
  try {
    try {
      const user = await sdk.authenticateRequest(req);
      if (!user) {
        res.status(401).json({ error: "請先登入" });
        return;
      }
    } catch {
      res.status(401).json({ error: "請先登入" });
      return;
    }

    const { semester, branch, format } = req.query as { semester?: string; branch?: string; format?: string };
    if (!semester || !branch) {
      res.status(400).json({ error: "Missing semester or branch" });
      return;
    }

    const database = await getDb();
    if (!database) {
      res.status(500).json({ error: "Database not available" });
      return;
    }

    // Fetch timetable data
    const rows = await database
      .select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        courseName: courses.name,
        courseSubject: courses.subject,
        teacherName: teachers.name,
        classroomName: classrooms.name,
      })
      .from(schedules)
      .innerJoin(courses, eq(schedules.courseId, courses.id))
      .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
      .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
      .where(
        and(
          eq(schedules.semester, semester),
          eq(classrooms.branch, branch),
          isNull(schedules.deletedAt),
          sql`${schedules.status} != 'cancelled'`
        )
      );

    const html = generateTimetableHtml(rows, branch, semester);

    // If format=html, return HTML directly for print preview
    if (format === "html") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(html);
      return;
    }

    // Generate real PDF using puppeteer-core
    try {
      const puppeteer = await import("puppeteer-core");
      // Find chromium binary
      const { execSync } = await import("child_process");
      let executablePath = "/usr/bin/chromium-browser";
      try {
        executablePath = execSync("which chromium-browser || which chromium || which google-chrome", { encoding: "utf-8" }).trim().split("\n")[0];
      } catch { /* use default */ }

      const browser = await puppeteer.default.launch({
        executablePath,
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
      });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        landscape: true,
        printBackground: true,
        margin: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" },
      });
      await browser.close();

      const safeFilename = encodeURIComponent(`timetable_${branch}_${semester}.pdf`);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${safeFilename}`);
      res.send(Buffer.from(pdfBuffer));
    } catch (puppeteerErr: any) {
      // Fallback: return HTML if puppeteer fails (e.g., no chromium in deploy)
      console.warn("Puppeteer PDF failed, falling back to HTML:", puppeteerErr.message);
      const safeHtmlFilename = encodeURIComponent(`timetable_${branch}_${semester}.html`);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${safeHtmlFilename}`);
      res.send(html);
    }
  } catch (err: any) {
    console.error("PDF export error:", err);
    res.status(500).json({ error: err.message || "PDF generation failed" });
  }
}
