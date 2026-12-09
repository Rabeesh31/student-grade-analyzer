const state = {
  classes: {},
  subjects: [],
  maxMark: 100,
  passMark: 35,
  maxSubjects: 12,
  maxSubjectName: 40,
  currentClass: "",
  toastTimer: null,
};

const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
const currentStudents = () => state.classes[state.currentClass] || [];
const gradeFor = (average) => {
  if (average >= 90) return "A+";
  if (average >= 80) return "A";
  if (average >= 70) return "B";
  if (average >= 60) return "C";
  if (average >= 50) return "D";
  if (average >= state.passMark) return "E";
  return "F";
};
const makeRecord = (name, marks) => {
  const total = Object.values(marks).reduce((sum, mark) => sum + mark, 0);
  const average = round(total / Object.keys(marks).length);
  return {
    name,
    marks,
    total,
    average,
    grade: gradeFor(average),
    status: Object.values(marks).every((mark) => mark >= state.passMark) ? "Pass" : "Fail",
  };
};
const sortedStudents = (students) => [...students].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
const classStats = (students) => {
  if (!students.length) return null;
  const passed = students.filter((student) => student.status === "Pass").length;
  return {
    count: students.length,
    average: round(students.reduce((sum, student) => sum + student.average, 0) / students.length),
    passRate: round((passed / students.length) * 100),
    topper: sortedStudents(students)[0],
  };
};

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function countUp(element, target) {
  const previous = Number(element.dataset.value || 0);
  element.dataset.value = target;
  if (reducedMotion || previous === target) { element.textContent = target; return; }
  const start = performance.now();
  const duration = 900;
  const decimals = Number.isInteger(target) ? 0 : 2;
  const tick = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    element.textContent = (previous + (target - previous) * eased).toFixed(t === 1 ? decimals : 1).replace(/\.0$/, "");
    if (t < 1) requestAnimationFrame(tick); else element.textContent = target;
  };
  requestAnimationFrame(tick);
}

function showToast(message, isError = false) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("visible"), 3000);
}

function setSaveStatus(text, isError = false) {
  $("#save-status").textContent = text;
  $(".save-status i").style.background = isError ? "#ffb703" : "#ff1f4b";
}

async function persistClasses() {
  setSaveStatus("Saving…");
  const response = await fetch("/api/classes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ classes: state.classes, subjects: state.subjects }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not save student data.");
  setSaveStatus("All changes saved");
}

function studentAvatar(name, index = 0) {
  return `<span class="student-avatar avatar-${index % 4}">${escapeHTML(initials(name))}</span>`;
}

function studentRow(student, index, actions = false) {
  const statusClass = student.status === "Pass" ? "pass" : "fail";
  const actionCell = actions
    ? `<td><div class="action-cell"><button class="small-action" data-action="report" data-name="${escapeHTML(student.name)}">Report</button><button class="small-action delete" data-action="delete" data-name="${escapeHTML(student.name)}" aria-label="Delete ${escapeHTML(student.name)}">Delete</button></div></td>`
    : `<td><button class="row-action" data-action="report" data-name="${escapeHTML(student.name)}" aria-label="View ${escapeHTML(student.name)} report">↗</button></td>`;
  return `<tr>
    <td><div class="table-person">${studentAvatar(student.name, index)}${escapeHTML(student.name)}</div></td>
    <td>${student.total} <span class="muted">/ ${state.maxMark * state.subjects.length}</span></td>
    <td>${student.average}%</td>
    <td><span class="grade-pill">${escapeHTML(student.grade)}</span></td>
    <td><span class="status-pill ${statusClass}">${escapeHTML(student.status)}</span></td>
    ${actionCell}
  </tr>`;
}

function renderClassPicker() {
  const picker = $("#class-picker");
  const names = Object.keys(state.classes);
  if (!names.includes(state.currentClass)) state.currentClass = names[0] || "";
  picker.innerHTML = names.map((name) =>
    `<option value="${escapeHTML(name)}" ${name === state.currentClass ? "selected" : ""}>${escapeHTML(name)}</option>`
  ).join("");
}

function renderDashboard() {
  const students = currentStudents();
  const stats = classStats(students);
  const topper = stats?.topper;
  countUp($("#stat-students"), stats?.count ?? 0);
  countUp($("#stat-average"), stats?.average ?? 0);
  countUp($("#stat-pass"), stats?.passRate ?? 0);
  $("#stat-topper").textContent = topper?.name ?? "—";
  $("#topper-score").textContent = topper ? `${topper.total} total marks · ${topper.grade}` : "No results yet";

  $("#subject-performance").innerHTML = state.subjects.map((subject) => {
    const average = students.length
      ? round(students.reduce((sum, student) => sum + student.marks[subject], 0) / students.length)
      : 0;
    return `<div class="subject-row">
      <span class="subject-name">${escapeHTML(subject)}</span>
      <div class="progress-track"><div class="progress-fill" style="--progress:${Math.min(average, 100)}%"></div></div>
      <span class="subject-score">${average}</span>
    </div>`;
  }).join("");

  const ranked = sortedStudents(students).slice(0, 4);
  $("#top-students").innerHTML = ranked.length ? ranked.map((student, index) => `
    <div class="rank-row">
      <span class="rank-number">${String(index + 1).padStart(2, "0")}</span>
      <div class="rank-person">${studentAvatar(student.name, index)}<div><div class="rank-name">${escapeHTML(student.name)}</div><div class="rank-grade">Grade ${escapeHTML(student.grade)}</div></div></div>
      <span class="rank-score">${student.total}</span>
    </div>`).join("") : '<div class="empty-state">Add your first student to see the leaderboard.</div>';

  const recent = sortedStudents(students).slice(0, 5);
  $("#recent-table").innerHTML = recent.length
    ? recent.map((student, index) => studentRow(student, index)).join("")
    : '<tr><td colspan="6"><div class="empty-state">No student results yet. Add a student to get started.</div></td></tr>';
}

function renderStudents() {
  const search = $("#student-search").value.trim().toLowerCase();
  const students = sortedStudents(currentStudents());
  const visible = students.filter((student) => student.name.toLowerCase().includes(search));
  $("#directory-title").textContent = state.currentClass || "All students";
  $("#directory-count").textContent = `${students.length} student${students.length === 1 ? "" : "s"}`;
  $("#students-table").innerHTML = visible.length
    ? visible.map((student, index) => studentRow(student, index, true)).join("")
    : `<tr><td colspan="6"><div class="empty-state">${students.length ? "No students match your search." : "This class is empty. Add a student to begin."}</div></td></tr>`;
}

function renderClasses() {
  const entries = Object.entries(state.classes);
  $("#class-summary-grid").innerHTML = entries.map(([name, students], index) => {
    const stats = classStats(students);
    return `<article class="class-card" style="animation-delay:${index * 45}ms">
      <div class="class-card-top"><span>CLASS ${String(index + 1).padStart(2, "0")}</span><span>${stats?.count ?? 0} students</span></div>
      <h3>${escapeHTML(name)}</h3>
      <div class="class-card-metrics">
        <div><strong>${stats?.average ?? "—"}${stats ? "%" : ""}</strong><span>Average</span></div>
        <div><strong>${stats?.passRate ?? "—"}${stats ? "%" : ""}</strong><span>Pass rate</span></div>
      </div>
    </article>`;
  }).join("");
  $("#classes-table").innerHTML = entries.map(([name, students]) => {
    const stats = classStats(students);
    return `<tr>
      <td><div class="table-person">${escapeHTML(name)}</div></td>
      <td>${stats?.count ?? 0}</td>
      <td>${stats ? `${stats.average}%` : "—"}</td>
      <td>${stats ? `${stats.passRate}%` : "—"}</td>
      <td>${stats ? escapeHTML(stats.topper.name) : "—"}</td>
    </tr>`;
  }).join("");
}

function render() {
  renderClassPicker();
  renderDashboard();
  renderStudents();
  renderClasses();
}

function openReport(name) {
  const student = currentStudents().find((entry) => entry.name === name);
  if (!student) return;
  $("#report-content").innerHTML = `
    <p class="eyebrow">STUDENT REPORT CARD</p>
    <div class="report-header"><h2>${escapeHTML(student.name)}</h2><div class="report-average">${student.average}%<span>Overall average</span></div></div>
    ${state.subjects.map((subject) => `<div class="report-subject"><span>${escapeHTML(subject)}</span><div class="progress-track"><div class="progress-fill" style="--progress:${student.marks[subject]}%"></div></div><strong>${student.marks[subject]}</strong></div>`).join("")}
    <div class="report-footer"><span>Total: <strong>${student.total} / ${state.maxMark * state.subjects.length}</strong></span><span>Grade: <strong>${escapeHTML(student.grade)}</strong> · <strong>${escapeHTML(student.status)}</strong></span></div>`;
  $("#report-dialog").showModal();
}

function openStudentDialog() {
  $("#student-error").textContent = "";
  $("#student-form").reset();
  $("#marks-fields").innerHTML = state.subjects.map((subject, index) => `
    <div class="mark-field"><label for="mark-${index}">${escapeHTML(subject)} (0–${state.maxMark})</label>
    <input class="text-input" id="mark-${index}" name="mark" type="number" min="0" max="${state.maxMark}" step="any" placeholder="0–${state.maxMark}" required></div>`).join("");
  $("#student-dialog").showModal();
  $("#student-name").focus();
}

function switchView(view) {
  document.querySelectorAll(".view-panel").forEach((panel) => panel.classList.toggle("active", panel.id === `view-${view}`));
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  const titles = { dashboard: "Overview", students: "Students", classes: "Classes" };
  $("#breadcrumb-view").textContent = titles[view] || titles.dashboard;
}

function exportCSV() {
  const rows = [["Class", "Name", ...state.subjects, "Total", "Average", "Grade", "Status"]];
  for (const [className, students] of Object.entries(state.classes)) {
    for (const student of students) {
      rows.push([className, student.name, ...state.subjects.map((subject) => student.marks[subject]), student.total, student.average, student.grade, student.status]);
    }
  }
  if (rows.length === 1) {
    showToast("There are no student results to export.", true);
    return;
  }
  const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "student-grade-report.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
  showToast("Your class report has been exported.");
}

async function handleStudentSubmit(event) {
  event.preventDefault();
  const name = $("#student-name").value.trim();
  const marks = {};
  const inputs = [...$("#marks-fields").querySelectorAll('input[name="mark"]')];
  for (let index = 0; index < inputs.length; index += 1) {
    const mark = Number(inputs[index].value);
    if (!Number.isFinite(mark) || mark < 0 || mark > state.maxMark) {
      $("#student-error").textContent = `${state.subjects[index]} must be a number from 0 to ${state.maxMark}.`;
      return;
    }
    marks[state.subjects[index]] = mark;
  }
  if (currentStudents().some((student) => student.name.toLowerCase() === name.toLowerCase())) {
    $("#student-error").textContent = "A student with this name already exists in this class.";
    return;
  }
  const record = makeRecord(name, marks);
  currentStudents().push(record);
  try {
    await persistClasses();
    $("#student-dialog").close();
    render();
    showToast(`${name} was added to ${state.currentClass}.`);
  } catch (error) {
    currentStudents().pop();
    setSaveStatus("Save failed", true);
    $("#student-error").textContent = error.message;
  }
}

async function handleClassSubmit(event) {
  event.preventDefault();
  const name = $("#class-name").value.trim();
  if (!name) {
    $("#class-error").textContent = "Enter a class name.";
    return;
  }
  if (Object.keys(state.classes).some((existing) => existing.toLowerCase() === name.toLowerCase())) {
    $("#class-error").textContent = "A class with this name already exists.";
    return;
  }
  state.classes[name] = [];
  const previousClass = state.currentClass;
  state.currentClass = name;
  try {
    await persistClasses();
    $("#class-dialog").close();
    render();
    showToast(`${name} is ready for students.`);
  } catch (error) {
    delete state.classes[name];
    state.currentClass = previousClass;
    setSaveStatus("Save failed", true);
    $("#class-error").textContent = error.message;
  }
}

async function deleteStudent(name) {
  if (!window.confirm(`Remove ${name} and their results from ${state.currentClass}?`)) return;
  const students = currentStudents();
  const index = students.findIndex((student) => student.name === name);
  if (index < 0) return;
  const [removed] = students.splice(index, 1);
  try {
    await persistClasses();
    render();
    showToast(`${name} was removed.`);
  } catch (error) {
    students.splice(index, 0, removed);
    setSaveStatus("Save failed", true);
    render();
    showToast(error.message, true);
  }
}

/* ---------- subject editor ---------- */
function subjectRowHTML(row, index) {
  const isNew = row.original === null;
  return `<div class="subject-edit-row${row.fresh ? " enter" : ""}" data-index="${index}">
    <input class="text-input subject-name-input" value="${escapeHTML(row.name)}" maxlength="${state.maxSubjectName}" placeholder="Subject name" aria-label="Subject name" required>
    <input class="text-input fill-input" type="number" min="0" max="${state.maxMark}" step="any" value="${escapeHTML(row.fill)}" ${isNew ? "" : "disabled"} title="${isNew ? "Mark given to existing students" : "Existing subject: marks are kept"}" aria-label="Start mark">
    <button class="remove-subject" type="button" aria-label="Remove subject" title="Remove subject">×</button>
  </div>`;
}

function syncSubjectRows() {
  document.querySelectorAll("#subject-editor .subject-edit-row").forEach((el) => {
    const row = subjectRows[Number(el.dataset.index)];
    if (!row) return;
    row.name = el.querySelector(".subject-name-input").value;
    row.fill = el.querySelector(".fill-input").value;
  });
}

let subjectRows = [];
function renderSubjectEditor() {
  $("#subject-editor").innerHTML = subjectRows.map(subjectRowHTML).join("");
  subjectRows.forEach((row) => { row.fresh = false; });
  $("#add-subject-row").disabled = subjectRows.length >= state.maxSubjects;
}

function openSubjectDialog() {
  subjectRows = state.subjects.map((name) => ({ original: name, name, fill: "0" }));
  $("#subject-error").textContent = "";
  renderSubjectEditor();
  $("#subject-dialog").showModal();
}

async function handleSubjectSubmit(event) {
  event.preventDefault();
  syncSubjectRows();
  const rows = subjectRows.map((row) => ({ ...row, name: row.name.replace(/\s+/g, " ").trim() }));
  const error = (message) => { $("#subject-error").textContent = message; };
  if (!rows.length) return error("Keep at least one subject.");
  const seen = new Set();
  for (const row of rows) {
    if (!row.name) return error("Subject names cannot be empty.");
    if (row.name.length > state.maxSubjectName) return error(`Subject names can be at most ${state.maxSubjectName} characters.`);
    if (seen.has(row.name.toLowerCase())) return error(`"${row.name}" appears more than once.`);
    seen.add(row.name.toLowerCase());
    if (row.original === null) {
      const fill = Number(row.fill);
      if (row.fill === "" || !Number.isFinite(fill) || fill < 0 || fill > state.maxMark) return error(`Start mark for "${row.name}" must be 0 to ${state.maxMark}.`);
    }
  }
  const removed = state.subjects.filter((name) => !rows.some((row) => row.original === name));
  if (removed.length && !window.confirm(`Remove ${removed.join(", ")} and delete its marks for every student?`)) return;

  const previous = { subjects: state.subjects, classes: state.classes };
  const nextClasses = {};
  for (const [className, students] of Object.entries(state.classes)) {
    nextClasses[className] = students.map((student) => {
      const marks = {};
      for (const row of rows) marks[row.name] = row.original === null ? Number(row.fill) : student.marks[row.original];
      return makeRecord(student.name, marks);
    });
  }
  state.subjects = rows.map((row) => row.name);
  state.classes = nextClasses;
  try {
    await persistClasses();
    $("#subject-dialog").close();
    render();
    showToast("Subjects updated.");
  } catch (err) {
    state.subjects = previous.subjects;
    state.classes = previous.classes;
    setSaveStatus("Save failed", true);
    error(err.message);
  }
}

/* ---------- visual effects ---------- */
function setGreeting() {
  const hour = new Date().getHours();
  $("#greeting").textContent = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function initPointerEffects() {
  const glow = $("#cursor-glow");
  let px = innerWidth / 2, py = innerHeight * 0.4, pending = false;
  window.addEventListener("pointermove", (event) => {
    px = event.clientX; py = event.clientY;
    window.glyphPointer = { x: px, y: py };
    if (!pending) {
      pending = true;
      requestAnimationFrame(() => { glow.style.transform = `translate3d(${px}px, ${py}px, 0)`; pending = false; });
    }
    const card = event.target.closest?.(".stat-card, .panel, .class-card");
    if (card) {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
      if (!reducedMotion && card.matches(".stat-card, .class-card")) {
        const rx = ((event.clientY - rect.top) / rect.height - 0.5) * -8;
        const ry = ((event.clientX - rect.left) / rect.width - 0.5) * 8;
        card.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
      }
    }
  }, { passive: true });
  document.addEventListener("pointerout", (event) => {
    const card = event.target.closest?.(".stat-card, .class-card");
    if (card && !card.contains(event.relatedTarget)) card.style.transform = "";
  });
}

function initGlyphField() {
  const canvas = $("#glyph-field");
  const ctx = canvas.getContext("2d");
  const chars = ["A+", "A", "B", "C", "D", "E", "F", "100", "95", "0", "1", "7", "42", "%", "Σ", "π", "∫", "√", "Δ", "∞", "≥", "✓", "+", "÷", "×", "="];
  let width = 0, height = 0, dpr = 1, glyphs = [];
  const rand = (min, max) => min + Math.random() * (max - min);

  const make = (initial) => {
    const depth = Math.random();
    return {
      char: chars[Math.floor(Math.random() * chars.length)],
      x: rand(0, width),
      y: initial ? rand(0, height) : height + 60,
      depth,
      size: 14 + depth * 46,
      speed: 0.12 + depth * 0.55,
      sway: rand(0.4, 1.6),
      phase: rand(0, Math.PI * 2),
      rot: rand(-0.5, 0.5),
      spin: rand(-0.004, 0.004),
      pink: Math.random() < 0.3,
      vx: 0, vy: 0,
    };
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = innerWidth; height = innerHeight;
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(70, Math.max(24, (width * height) / 26000)));
    glyphs = Array.from({ length: count }, () => make(true));
  };

  let time = 0;
  const draw = () => {
    time += 0.016;
    ctx.clearRect(0, 0, width, height);
    const pointer = window.glyphPointer;
    for (const g of glyphs) {
      g.y -= g.speed;
      g.rot += g.spin;
      let x = g.x + Math.sin(time * g.sway + g.phase) * (14 + g.depth * 22);
      if (pointer) {
        const dx = x - pointer.x, dy = g.y - pointer.y, dist = Math.hypot(dx, dy);
        if (dist < 170) { const force = (1 - dist / 170) * 1.6; g.vx += (dx / dist) * force; g.vy += (dy / dist) * force; }
      }
      g.vx *= 0.92; g.vy *= 0.92;
      g.x += g.vx; g.y += g.vy;
      x += 0;
      if (g.y < -80) Object.assign(g, make(false), { x: rand(0, width) });
      const fadeEdge = Math.min(1, Math.max(0, g.y / 140), Math.max(0, (height - g.y) / 80 + 0.2));
      const alpha = (0.07 + g.depth * 0.3) * fadeEdge;
      const color = g.pink ? "255, 45, 120" : "255, 31, 75";
      ctx.save();
      ctx.translate(x, g.y);
      ctx.rotate(g.rot);
      ctx.font = `800 ${g.size}px Orbitron, Rajdhani, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = `rgba(${color}, ${alpha + 0.2})`;
      ctx.shadowBlur = 6 + g.depth * 18;
      if (g.depth > 0.7) { ctx.fillStyle = `rgba(${color}, ${alpha * 0.35})`; ctx.fillText(g.char, 0, 0); ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${color}, ${alpha * 1.6})`; ctx.strokeText(g.char, 0, 0); }
      else { ctx.fillStyle = `rgba(${color}, ${alpha})`; ctx.fillText(g.char, 0, 0); }
      ctx.restore();
    }
    if (!reducedMotion) requestAnimationFrame(draw);
  };

  resize();
  window.addEventListener("resize", resize);
  draw();
}

async function start() {
  try {
    const response = await fetch("/api/classes");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load class data.");
    state.classes = data.classes;
    state.subjects = data.subjects;
    state.maxMark = data.maxMark;
    state.passMark = data.passMark;
    state.maxSubjects = data.maxSubjects || state.maxSubjects;
    state.maxSubjectName = data.maxSubjectName || state.maxSubjectName;
    state.currentClass = Object.keys(state.classes)[0] || "";
    render();
    setSaveStatus("All changes saved");
  } catch (error) {
    setSaveStatus("Connection error", true);
    showToast(error.message, true);
  }
}

document.querySelectorAll(".nav-link").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
document.querySelectorAll("[data-open-view]").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.openView)));
$("#class-picker").addEventListener("change", (event) => {
  state.currentClass = event.target.value;
  render();
});
$("#top-add-student").addEventListener("click", openStudentDialog);
$("#students-add").addEventListener("click", openStudentDialog);
$("#student-form").addEventListener("submit", handleStudentSubmit);
$("#student-search").addEventListener("input", renderStudents);
$("#add-class-button").addEventListener("click", () => {
  $("#class-error").textContent = "";
  $("#class-form").reset();
  $("#class-dialog").showModal();
  $("#class-name").focus();
});
$("#class-form").addEventListener("submit", handleClassSubmit);
$("#export-button").addEventListener("click", exportCSV);
document.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => $(`#${button.dataset.closeDialog}`).close()));
document.addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]");
  if (!action) return;
  if (action.dataset.action === "report") openReport(action.dataset.name);
  if (action.dataset.action === "delete") deleteStudent(action.dataset.name);
});
$("#nav-subjects").addEventListener("click", openSubjectDialog);
$("#edit-subjects-panel").addEventListener("click", openSubjectDialog);
$("#subject-form").addEventListener("submit", handleSubjectSubmit);
$("#add-subject-row").addEventListener("click", () => {
  syncSubjectRows();
  if (subjectRows.length >= state.maxSubjects) return;
  subjectRows.push({ original: null, name: "", fill: "0", fresh: true });
  renderSubjectEditor();
  const inputs = document.querySelectorAll("#subject-editor .subject-name-input");
  inputs[inputs.length - 1]?.focus();
});
$("#subject-editor").addEventListener("click", (event) => {
  const button = event.target.closest(".remove-subject");
  if (!button) return;
  syncSubjectRows();
  if (subjectRows.length <= 1) { $("#subject-error").textContent = "Keep at least one subject."; return; }
  subjectRows.splice(Number(button.closest(".subject-edit-row").dataset.index), 1);
  renderSubjectEditor();
});
setGreeting();
start();
