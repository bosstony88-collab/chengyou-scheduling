// Verify existing data against the schedule images and import missing records
import mysql from 'mysql2/promise';

const url = new URL(process.env.DATABASE_URL);
const conn = await mysql.createConnection({
  host: url.hostname,
  port: url.port || 3306,
  user: url.username,
  password: url.password,
  database: url.pathname.slice(1),
  ssl: { rejectUnauthorized: true }
});

// Get all existing 115-6 english schedules
const [existing] = await conn.query(`
  SELECT s.id, c.name as courseName, c.branch, t.name as teacher, s.dayOfWeek, s.startTime, s.endTime, s.courseId, s.teacherId
  FROM schedules s 
  JOIN courses c ON s.courseId=c.id 
  JOIN teachers t ON s.teacherId=t.id 
  WHERE s.semester='115-6' AND s.deletedAt IS NULL AND c.department='english'
  ORDER BY c.branch, s.dayOfWeek, s.startTime
`);

console.log(`Total existing 115-6 english schedules: ${existing.length}`);
console.log('\nBy branch:');
const byBranch = {};
existing.forEach(r => { byBranch[r.branch] = (byBranch[r.branch] || 0) + 1; });
Object.entries(byBranch).sort().forEach(([b, c]) => console.log(`  ${b}: ${c}`));

// Get all courses and teachers for reference
const [courses] = await conn.query("SELECT id, name, branch FROM courses WHERE department='english' AND deletedAt IS NULL");
const [teachers] = await conn.query("SELECT id, name FROM teachers WHERE deletedAt IS NULL");

console.log('\n=== Expected from images ===');
// From the images, here's what we should have:
// 大有: SF4A(D1,D4), SF2A(D1,D4), SF5B(D3,D5), Pre-GEPT1(D3,D5), DaYou Greeting(D5), English Improvement(D5) = 10 schedules
// 北門: SF1A(D2,D5), SF3A(D3,D5), SF4A(D3,D5), SF6(D1,D4), LS1A(D1,D4), 北門繪本班(D3) = 11 schedules  
// 青二: SF1A(D1,D4), SF3A(D1,D4), SF4A(D3,D5), SF9A(D1), Pre-GEPT(D4), Chinge Greeting(D4), English Improvement(D4) = 11 schedules
// 大成: DaCheng Greeting(D3,D4), English Improvement(D3,D4), SF3B(D1,D4), SF1A(D3,D5), SF3A(D3,D5), SF4A(D3), SF4A+B(D5), SF6A(D3,D5), SF7A+B(D1,D4), SF9(D3), 1A繪本班(D2) = 21 schedules
// 中路: ZhoneRoad Greeting(D2), SF1A(D2,D5), SF3A(D3,D4), SF4A(D1,D4), SF6A(D1,D4) = 9 schedules
// 慈文: TzuWen Greeting(D2,D3), TsuWen English Improvement(D3), SF1A(D1), SF3A(D2,D5), SF4A(D1,D5), SF4B(D3,D5), SF6A(D3,D5), SF7A(D1), SF9A(D2,D5), 美語繪本班基礎(D2), 美語繪本班進階(D5), 英檢班(D6) = many
// 莊敬: SF2A(D1,D3), SF4A(D3,D5), SF5A(D2,D5), SF7A(D1,D5), SF8A(D3,D5), 繪本班(D5), English Improvement(D1,D2), Zhuang1 Greeting(D2) = many

// Let's list what we have per branch
console.log('\n=== Existing detail by branch ===');
const branches = ['大有', '北門', '青二', '大成', '中路', '慈文', '莊敬'];
for (const branch of branches) {
  const branchSchedules = existing.filter(r => r.branch === branch);
  console.log(`\n--- ${branch} (${branchSchedules.length} schedules) ---`);
  branchSchedules.forEach(r => {
    console.log(`  D${r.dayOfWeek} ${r.startTime}-${r.endTime} | ${r.courseName} | ${r.teacher}`);
  });
}

await conn.end();
