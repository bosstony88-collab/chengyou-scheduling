/**
 * 匯入美語班課表到排課系統
 * 115年6月 - 7個分校美語班課表
 */
import mysql from 'mysql2/promise';
import fs from 'fs';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL not set');
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(new URL('./english_schedule_data.json', import.meta.url), 'utf-8'));

async function main() {
  const url = new URL(DATABASE_URL);
  const conn = await mysql.createConnection({
    host: url.hostname,
    port: url.port || 3306,
    user: url.username,
    password: url.password,
    database: url.pathname.slice(1),
    ssl: { rejectUnauthorized: true }
  });

  console.log('Connected to database');

  // 1. Get existing teachers
  const [existingTeachers] = await conn.query('SELECT id, name FROM teachers WHERE deletedAt IS NULL');
  const teacherMap = {};
  existingTeachers.forEach(t => { teacherMap[t.name.toLowerCase()] = t.id; });
  console.log(`Found ${existingTeachers.length} existing teachers`);

  // 2. Get existing courses
  const [existingCourses] = await conn.query('SELECT id, name, branch FROM courses WHERE deletedAt IS NULL');
  const courseMap = {};
  existingCourses.forEach(c => { courseMap[`${c.name}|${c.branch}`] = c.id; });
  console.log(`Found ${existingCourses.length} existing courses`);

  // 3. Get existing classrooms
  const [existingClassrooms] = await conn.query('SELECT id, name, branch FROM classrooms WHERE deletedAt IS NULL');
  const classroomMap = {};
  existingClassrooms.forEach(c => { classroomMap[`${c.branch}`] = c.id; }); // fallback: first classroom per branch
  // Build a better map: branch -> first classroom id
  const branchClassroomMap = {};
  existingClassrooms.forEach(c => {
    if (!branchClassroomMap[c.branch]) branchClassroomMap[c.branch] = c.id;
  });
  console.log(`Found ${existingClassrooms.length} existing classrooms`);

  // 4. Collect unique teachers from schedule data that don't exist yet
  const allTeacherNames = new Set();
  data.schedules.forEach(s => {
    // Handle multi-teacher: "Roger+John" -> ["Roger", "John"]
    const primary = s.teacher.split('+')[0].trim();
    allTeacherNames.add(primary);
  });

  // Create missing teachers
  let newTeacherCount = 0;
  for (const name of allTeacherNames) {
    if (!teacherMap[name.toLowerCase()]) {
      const id = `t_eng_${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      try {
        await conn.query(
          `INSERT INTO teachers (id, name, subject, status, createdAt, updatedAt) VALUES (?, ?, '美語', 'active', NOW(), NOW())`,
          [id, name]
        );
        teacherMap[name.toLowerCase()] = id;
        newTeacherCount++;
        console.log(`  Created teacher: ${name} (${id})`);
      } catch (e) {
        if (e.code === 'ER_DUP_ENTRY') {
          // Already exists, fetch it
          const [rows] = await conn.query('SELECT id FROM teachers WHERE id = ?', [id]);
          if (rows.length) teacherMap[name.toLowerCase()] = rows[0].id;
        } else {
          console.error(`  Error creating teacher ${name}:`, e.message);
        }
      }
    }
  }
  console.log(`Created ${newTeacherCount} new teachers`);

  // 5. Create missing courses
  let newCourseCount = 0;
  const coursesToCreate = new Map(); // key: name|branch -> schedule entry
  data.schedules.forEach(s => {
    const key = `${s.courseName}|${s.branch}`;
    if (!courseMap[key] && !coursesToCreate.has(key)) {
      coursesToCreate.set(key, s);
    }
  });

  for (const [key, s] of coursesToCreate) {
    const id = `c_eng_${s.branch}_${s.courseName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 20)}_${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 5)}`;
    try {
      await conn.query(
        `INSERT INTO courses (id, name, branch, subject, gradeLevel, hoursPerWeek, department, enrolledCount, createdAt, updatedAt)
         VALUES (?, ?, ?, '美語', '國小', 2, '美語', ?, NOW(), NOW())`,
        [id, s.courseName, s.branch, s.enrolledCount || 0]
      );
      courseMap[key] = id;
      newCourseCount++;
    } catch (e) {
      console.error(`  Error creating course ${key}:`, e.message);
    }
  }
  console.log(`Created ${newCourseCount} new courses`);

  // 6. Insert schedules
  let insertedCount = 0;
  let skippedCount = 0;
  const semester = data.semester;

  for (const s of data.schedules) {
    const primaryTeacher = s.teacher.split('+')[0].trim();
    const teacherId = teacherMap[primaryTeacher.toLowerCase()];
    const courseKey = `${s.courseName}|${s.branch}`;
    const courseId = courseMap[courseKey];
    const classroomId = branchClassroomMap[s.branch] || null;

    if (!teacherId) {
      console.warn(`  SKIP: No teacher found for "${primaryTeacher}" (${s.courseName} @ ${s.branch})`);
      skippedCount++;
      continue;
    }
    if (!courseId) {
      console.warn(`  SKIP: No course found for "${courseKey}"`);
      skippedCount++;
      continue;
    }

    const scheduleId = `sch_eng_${s.branch}_${s.dayOfWeek}_${s.startTime.replace(':', '')}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      await conn.query(
        `INSERT INTO schedules (id, courseId, teacherId, classroomId, dayOfWeek, startTime, endTime, semester, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [scheduleId, courseId, teacherId, classroomId, s.dayOfWeek, s.startTime, s.endTime, semester]
      );
      insertedCount++;
    } catch (e) {
      console.error(`  Error inserting schedule:`, e.message, s);
      skippedCount++;
    }
  }

  console.log(`\n=== Import Summary ===`);
  console.log(`Semester: ${semester}`);
  console.log(`New teachers created: ${newTeacherCount}`);
  console.log(`New courses created: ${newCourseCount}`);
  console.log(`Schedules inserted: ${insertedCount}`);
  console.log(`Schedules skipped: ${skippedCount}`);
  console.log(`Total entries processed: ${data.schedules.length}`);

  await conn.end();
}

main().catch(e => { console.error(e); process.exit(1); });
