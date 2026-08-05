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

const [existing] = await conn.query(`
  SELECT s.id, c.name as courseName, c.branch, t.name as teacher, s.dayOfWeek, s.startTime, s.endTime
  FROM schedules s 
  JOIN courses c ON s.courseId=c.id 
  JOIN teachers t ON s.teacherId=t.id 
  WHERE s.semester='115-6' AND s.deletedAt IS NULL AND c.department='english'
  ORDER BY c.branch, s.dayOfWeek, s.startTime
`);

console.log(`Total: ${existing.length}`);
const branches = ['大有', '北門', '青二', '大成', '中路', '慈文', '莊敬'];
for (const branch of branches) {
  const bs = existing.filter(r => r.branch === branch);
  console.log(`\n--- ${branch} (${bs.length}) ---`);
  bs.forEach(r => console.log(`  D${r.dayOfWeek} ${r.startTime}-${r.endTime} | ${r.courseName} | ${r.teacher}`));
}

await conn.end();
