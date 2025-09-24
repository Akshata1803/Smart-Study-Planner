/* script.js — Full updated version
   - Tasks + Undo + Confetti
   - Calendar (main only)
   - Fresh Add Task modal
   - Dark mode (persisted)
   - Quiz functionality + offline fallback + OpenTDB fetch
   - Stats charts (dashboard & detailed) + quiz score history chart
*/

let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let achievements = JSON.parse(localStorage.getItem('achievements')) || [];
let quizScores = JSON.parse(localStorage.getItem("quizScores")) || [];

const taskList = document.getElementById('taskList');
const modal = document.getElementById('taskModal');
const addBtn = document.getElementById('addBtn');
const saveBtn = document.getElementById('saveTask');
const closeBtn = document.getElementById('closeTask');
const searchBar = document.getElementById('searchBar');
const clearAllBtn = document.getElementById('clearAllTasks');

const undoNotification = document.getElementById('undoNotification');
const undoMessage = document.getElementById('undoMessage');
const undoBtn = document.getElementById('undoBtn');
const closeUndoBtn = document.getElementById('closeUndo');

const themeToggle = document.querySelector(".theme-toggle");
const quizContainer = document.getElementById("quizContainer");
const startQuizBtn = document.getElementById("startQuiz");

let calendar;
let statsChartSmall = null;
let statsChartDetailed = null;
let quizScoreChart = null;

// ------------------------- Quiz / Offline banks / mapping -------------------------
const subjectCategoryMap = {
  math: 19,
  science: 17,
  computer: 18,
  history: 23,
  geography: 22,
  english: 10,
  literature: 10
};

// Offline question banks (each has question, options, correctIndex)
const offlineBanks = {
  math: [
    { question: "What is 5 + 7?", options: ["10", "11", "12"], correctIndex: 2 },
    { question: "Square root of 16?", options: ["2", "4", "8"], correctIndex: 1 }
  ],
  science: [
    { question: "H2O is the chemical formula for:", options: ["Hydrogen", "Water", "Oxygen"], correctIndex: 1 },
    { question: "The Earth revolves around the:", options: ["Moon", "Sun", "Mars"], correctIndex: 1 }
  ],
  history: [
    { question: "Who was the first President of the United States?", options: ["Abraham Lincoln", "George Washington", "Thomas Jefferson"], correctIndex: 1 },
    { question: "World War II ended in which year?", options: ["1945", "1939", "1918"], correctIndex: 0 }
  ],
  english: [
    { question: "Choose the correct plural: 'Mouse' →", options: ["Mouses", "Mice", "Mousees"], correctIndex: 1 },
    { question: "A synonym of 'happy' is:", options: ["Sad", "Elated", "Angry"], correctIndex: 1 }
  ],
  computer: [
    { question: "HTML stands for:", options: ["HyperText Markup Language", "Home Tool Markup Language", "Hyperlinks Text Markup Level"], correctIndex: 0 },
    { question: "CSS is used for:", options: ["Structure", "Styling", "Programming"], correctIndex: 1 }
  ],
  geography: [
    { question: "Which is the largest ocean?", options: ["Atlantic", "Indian", "Pacific"], correctIndex: 2 },
    { question: "Mount Everest is in which range?", options: ["Andes", "Alps", "Himalayas"], correctIndex: 2 }
  ],
  literature: [
    { question: "Who wrote 'Romeo and Juliet'?", options: ["Shakespeare", "Dickens", "Austen"], correctIndex: 0 },
    { question: "'1984' author is:", options: ["Aldous Huxley", "George Orwell", "Ray Bradbury"], correctIndex: 1 }
  ]
};

// Helper: decode HTML entities returned by OpenTDB
function decodeHTML(html) {
  const txt = document.createElement("textarea");
  txt.innerHTML = html;
  return txt.value;
}

// ------------------------- Utility / UI helpers -------------------------
function getSubjectColor(subject) {
  subject = (subject || "").toLowerCase();
  if (subject.includes("math")) return "#b671fc";
  if (subject.includes("science")) return "#b11465";
  if (subject.includes("english")) return "#f099c9";
  return "#fbcfe8";
}

function getPriorityClass(priority) {
  if (priority === "high") return "priority-high";
  if (priority === "medium") return "priority-medium";
  return "priority-low";
}

function launchConfetti() {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 }
    });
  }
}

// ------------------------- Task rendering / CRUD / Undo -------------------------
function renderTasks() {
  taskList.innerHTML = '';
  const plannerTasks = document.getElementById('plannerTasks');
  if (plannerTasks) plannerTasks.innerHTML = '';

  // sort by priority
  const sortedTasks = [...tasks].sort((a, b) => {
    const order = { high: 3, medium: 2, low: 1 };
    return order[b.priority] - order[a.priority];
  });

  const query = (searchBar.value || "").toLowerCase();

  sortedTasks.forEach(task => {
    if (query && !task.title.toLowerCase().includes(query) && !task.subject.toLowerCase().includes(query)) return;

    const div = document.createElement('div');
    div.className = `task ${getPriorityClass(task.priority)} ${task.done ? 'done' : ''}`;
    div.innerHTML = `
      <span>
        <span class="subject-pill" style="background:${getSubjectColor(task.subject)}">${task.subject}</span>
        ${task.title} (${task.priority})
      </span>
      <div class="task-actions">
        <input type='checkbox' ${task.done ? 'checked' : ''} data-id="${task.id}" />
        <button class="delete-btn"><i class="fa-solid fa-trash"></i></button>
      </div>
    `;

    // Toggle done / confetti
    const checkbox = div.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('change', (e) => {
      const id = e.target.dataset.id;
      const t = tasks.find(x => x.id === id);
      if (t) {
        t.done = !!e.target.checked;
        saveTasks();
        renderTasks();
        if (t.done) launchConfetti();
      }
    });

    // Delete with Undo
    div.querySelector('.delete-btn').addEventListener('click', () => {
      if (!confirm("🗑️ Delete this task?")) return;
      const idx = tasks.findIndex(t => t.id === task.id);
      if (idx === -1) return;
      const deletedTask = tasks.splice(idx, 1)[0];
      saveTasks();
      renderTasks();

      // Show undo UI
      if (undoNotification && undoMessage && undoBtn && closeUndoBtn) {
        undoMessage.textContent = `Deleted: ${deletedTask.title}`;
        undoNotification.style.display = "flex";

        // restore once
        undoBtn.onclick = () => {
          tasks.push(deletedTask);
          saveTasks();
          renderTasks();
          undoNotification.style.display = "none";
        };

        // close without restoring
        closeUndoBtn.onclick = () => {
          undoNotification.style.display = "none";
        };

        // auto-hide
        setTimeout(() => {
          undoNotification.style.display = "none";
        }, 5000);
      }
    });

    taskList.appendChild(div);

    if (plannerTasks) {
      const li = document.createElement('li');
      li.textContent = `${task.title} (${task.subject}) - ${task.priority} - ${task.done ? 'Done' : 'Pending'}`;
      plannerTasks.appendChild(li);
    }
  });

  updateUI();
  updateAllCharts();
}

function saveTasks() {
  localStorage.setItem('tasks', JSON.stringify(tasks));
  updateUI();
  updateAllCharts();
}

// ------------------------- Calendar update -------------------------
function updateUI() {
  if (!calendar) return;
  calendar.removeAllEvents();
  tasks.forEach(t => {
    if (t.deadline && t.deadline.trim() !== "") {
      try {
        calendar.addEvent({
          id: t.id,
          title: `${t.title} (${t.subject})`,
          start: t.deadline,
          backgroundColor: getSubjectColor(t.subject)
        });
      } catch (e) {
        // ignore invalid dates
        console.warn("Invalid deadline for event:", t.deadline, e);
      }
    }
  });
}

// ------------------------- Charts: stats & quiz history -------------------------
function safeCtx(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  try {
    return el.getContext('2d');
  } catch (e) {
    return null;
  }
}

function updateStatsSmall() {
  const ctx = safeCtx('statsChart');
  if (!ctx) return;

  const done = tasks.filter(t => t.done).length;
  const pending = tasks.length - done;

  const labels = ['Done', 'Pending'];
  const data = [done, Math.max(0, pending)];

  if (!statsChartSmall) {
    statsChartSmall = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: ['#86efac', '#f9a8d4'],
          borderColor: 'rgba(0,0,0,0.05)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'bottom' } }
      }
    });
  } else {
    statsChartSmall.data.datasets[0].data = data;
    statsChartSmall.update();
  }
}

function updateStatsDetailed() {
  const ctx = safeCtx('statsChartSection');
  if (!ctx) return;

  // tasks per subject
  const counts = {};
  tasks.forEach(t => {
    const s = (t.subject || 'General').toLowerCase();
    counts[s] = (counts[s] || 0) + 1;
  });

  const labels = Object.keys(counts).map(k => k.charAt(0).toUpperCase() + k.slice(1));
  const data = Object.values(counts);

  if (!statsChartDetailed) {
    statsChartDetailed = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Tasks per Subject',
          data,
          backgroundColor: '#c084fc',
          borderColor: '#7c3aed',
          borderWidth: 1
        }]
      },
      options: { scales: { y: { beginAtZero: true } } }
    });
  } else {
    statsChartDetailed.data.labels = labels;
    statsChartDetailed.data.datasets[0].data = data;
    statsChartDetailed.update();
  }
}

function updateQuizScoreChart() {
  const ctx = safeCtx('quizScoreChart');
  if (!ctx) return;

  const labels = quizScores.map((s, i) => `Quiz ${i + 1} (${s.date})`);
  const data = quizScores.map(s => Math.round((s.score / s.total) * 100));

  if (!quizScoreChart) {
    quizScoreChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Quiz Performance (%)',
          data,
          borderColor: "#7c3aed",
          backgroundColor: "#d8b4fe",
          fill: true,
          tension: 0.3
        }]
      },
      options: {
        scales: { y: { min: 0, max: 100, ticks: { callback: v => v + "%" } } }
      }
    });
  } else {
    quizScoreChart.data.labels = labels;
    quizScoreChart.data.datasets[0].data = data;
    quizScoreChart.update();
  }
}

function updateAllCharts() {
  updateStatsSmall();
  updateStatsDetailed();
  updateQuizScoreChart();
}

// ------------------------- Quiz: load, render, flow -------------------------
let quizIndex = 0, quizScore = 0, quizSet = [];

function getSubjectsFromTasks() {
  // return unique subjects (lowercase)
  return [...new Set(tasks.map(t => (t.subject || 'General').toLowerCase()))].filter(Boolean);
}

async function loadQuizForSubject(subject) {
  subject = subject.toLowerCase();
  // prefer OpenTDB if category exists
  if (subjectCategoryMap[subject]) {
    const category = subjectCategoryMap[subject];
    try {
      const res = await fetch(`https://opentdb.com/api.php?amount=5&category=${category}&type=multiple`);
      const data = await res.json();
      if (data && data.results && data.results.length > 0) {
        return data.results.map(item => {
          // merge incorrect and correct, shuffle, and compute correctIndex
          const correct = decodeHTML(item.correct_answer || item.correctAnswer || "");
          const incorrect = (item.incorrect_answers || []).map(decodeHTML);
          const options = [...incorrect, correct].sort(() => Math.random() - 0.5);
          const correctIndex = options.indexOf(correct);
          return { question: decodeHTML(item.question), options, correctIndex };
        });
      }
    } catch (e) {
      console.warn("OpenTDB fetch failed, falling back to offline bank.", e);
    }
  }

  // fallback to offline bank if available
  if (offlineBanks[subject] && offlineBanks[subject].length > 0) {
    // already in correct format
    return offlineBanks[subject].map(q => ({
      question: q.question,
      options: q.options.slice(),
      correctIndex: q.correctIndex
    }));
  }

  // final generic fallback
  return [{ question: "General: The sun rises in the ___", options: ["West", "East"], correctIndex: 1 }];
}

function renderQuizQuestion() {
  if (!quizContainer) return;
  if (quizIndex >= quizSet.length) {
    quizContainer.innerHTML = `<h3>Quiz Completed ✅</h3><p>Your Score: ${quizScore}/${quizSet.length}</p>`;
    quizScores.push({ date: new Date().toLocaleDateString(), score: quizScore, total: quizSet.length });
    localStorage.setItem("quizScores", JSON.stringify(quizScores));
    updateQuizScoreChart();
    if (startQuizBtn) {
      startQuizBtn.style.display = "block";
      startQuizBtn.textContent = "Restart Quiz";
    }
    return;
  }

  const q = quizSet[quizIndex];
  quizContainer.innerHTML = `
    <h3>Q${quizIndex + 1}: ${q.question}</h3>
    <div class="quiz-options">
      ${q.options.map((opt, idx) => `<button class="quiz-option" data-idx="${idx}">${opt}</button>`).join("")}
    </div>
  `;

  document.querySelectorAll(".quiz-option").forEach(btn => {
    btn.addEventListener("click", () => {
      const chosen = parseInt(btn.dataset.idx, 10);
      // determine correctness
      if (chosen === q.correctIndex) {
        btn.classList.add("correct");
        quizScore++;
      } else {
        btn.classList.add("wrong");
      }
      // highlight correct option
      document.querySelectorAll(".quiz-option").forEach(b => {
        const i = parseInt(b.dataset.idx, 10);
        if (i === q.correctIndex) b.classList.add("correct");
        b.disabled = true;
      });

      setTimeout(() => {
        quizIndex++;
        renderQuizQuestion();
      }, 900);
    });
  });
}

// Start quiz handler
if (startQuizBtn) {
  startQuizBtn.addEventListener("click", async () => {
    const subjects = getSubjectsFromTasks();
    if (subjects.length === 0) {
      alert("No subjects available in tasks. Please add tasks with subjects first.");
      return;
    }
    // Ask user to pick a subject
    let subject = prompt("Choose subject for quiz: " + subjects.join(", "));
    if (!subject) return;
    subject = subject.toLowerCase().trim();
    if (!subjects.includes(subject)) {
      // try to match ignoring case, or pick first available
      const found = subjects.find(s => s.toLowerCase() === subject);
      if (!found) {
        alert("Subject not found in tasks. Using the first available subject: " + subjects[0]);
        subject = subjects[0];
      } else subject = found;
    }

    quizSet = await loadQuizForSubject(subject);
    quizIndex = 0;
    quizScore = 0;
    if (startQuizBtn) startQuizBtn.style.display = "none";
    renderQuizQuestion();
  });
}

// ------------------------- Section navigation -------------------------
const navButtons = document.querySelectorAll(".sidebar nav button");
const sections = document.querySelectorAll("main section");

navButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    navButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    sections.forEach(sec => sec.style.display = "none");
    const target = btn.getAttribute("data-section");
    const el = document.getElementById(target);
    if (el) el.style.display = "grid";
    // update charts if switching to stats
    if (target === 'statsSection') updateAllCharts();
  });
});

// ------------------------- Initialization -------------------------
document.addEventListener('DOMContentLoaded', () => {
  // Main calendar
  const calendarEl = document.getElementById('calendar');
  calendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next',
      center: 'title',
      right: ''
    },
    height: "auto",
    aspectRatio: 1.3,
    dayMaxEventRows: true
  });
  calendar.render();

  renderTasks();
  updateAllCharts();

  // Restore dark mode preference
  if (localStorage.getItem("darkMode") === "enabled") {
    document.body.classList.add("dark");
    const icon = themeToggle.querySelector("i");
    if (icon) { icon.classList.remove("fa-moon"); icon.classList.add("fa-sun"); }
  }
});

// ------------------------- Modal / Save / Clear -------------------------
addBtn.onclick = () => {
  modal.style.display = "flex";
  document.getElementById('title').value = "";
  document.getElementById('subject').value = "";
  document.getElementById('deadline').value = "";
  document.getElementById('priority').value = "medium";
};
closeBtn.onclick = () => modal.style.display = "none";

saveBtn.onclick = () => {
  const title = document.getElementById('title').value.trim();
  const subject = document.getElementById('subject').value.trim();
  const deadline = document.getElementById('deadline').value;
  const priority = document.getElementById('priority').value;
  if (!title || !subject) return alert("Fill all fields!");

  tasks.push({
    id: Date.now().toString(),
    title,
    subject,
    deadline,
    priority,
    done: false
  });

  saveTasks();
  modal.style.display = "none";
  renderTasks();
};

clearAllBtn.onclick = () => {
  if (!confirm("⚠️ Clear all tasks?")) return;
  tasks = [];
  achievements = [];
  saveTasks();
  renderTasks();
};

searchBar.addEventListener("input", renderTasks);

// ------------------------- Dark mode toggle (persist) -------------------------
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const icon = themeToggle.querySelector("i");
  if (document.body.classList.contains("dark")) {
    if (icon) { icon.classList.remove("fa-moon"); icon.classList.add("fa-sun"); }
    localStorage.setItem("darkMode", "enabled");
  } else {
    if (icon) { icon.classList.remove("fa-sun"); icon.classList.add("fa-moon"); }
    localStorage.setItem("darkMode", "disabled");
  }
});
