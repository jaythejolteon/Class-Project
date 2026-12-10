// The JavaScript file is shared by Dashboard and Calendar.
// Each feature runs only when its matching HTML element exists on the current page.
const deadlineForm = document.querySelector("#deadline-form");

// Update the clock once per second on the Calendar page.
const liveClock = document.querySelector("#live-clock");
if (liveClock) {
  function updateLiveClock() {
    const now = new Date();
    liveClock.textContent = now.toLocaleString([], {
      weekday: "short", month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit", second: "2-digit"
    });
    liveClock.dateTime = now.toISOString();
  }
  updateLiveClock();
  setInterval(updateLiveClock, 1000);
}

// localStorage stores deadlines in THIS browser, not in GitHub or Google Calendar.
// Both pages use the same key so assignments entered on the Dashboard are visible on Calendar.
const deadlineStorageKey = "studytrack-assignment-deadlines";
const reminderStorageKey = "studytrack-reminders-enabled";
const reminderFrequencyKey = "studytrack-reminder-frequency";
const reminderHistoryKey = "studytrack-reminder-history";

// One-time notifications use the existing 15-minute window.
// Repeating reminders start 1 hour before due (24 hours for hourly reminders).
const reminderOptions = Object.freeze({
  once: { label: "Once (last 15 minutes)", windowMinutes: 15, intervalMinutes: 0 },
  "5": { label: "Every 5 minutes (last hour)", windowMinutes: 60, intervalMinutes: 5 },
  "15": { label: "Every 15 minutes (last hour)", windowMinutes: 60, intervalMinutes: 15 },
  "30": { label: "Every 30 minutes (last hour)", windowMinutes: 60, intervalMinutes: 30 },
  "60": { label: "Every hour (last 24 hours)", windowMinutes: 1440, intervalMinutes: 60 }
});
function readReminderOption() {
  let value = "once";
  try { value = localStorage.getItem(reminderFrequencyKey) || "once"; } catch {}
  return reminderOptions[value] ? { ...reminderOptions[value], value } : { ...reminderOptions.once, value: "once" };
}
function readReminderHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(reminderHistoryKey) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function forgetReminderHistory(id) {
  try {
    const history = readReminderHistory();
    delete history[id];
    localStorage.setItem(reminderHistoryKey, JSON.stringify(history));
  } catch { /* Browser storage may be disabled. */ }
}


// Read and parse saved assignments. If storage is empty or corrupt, use an empty list.
function getSavedDeadlines() {
  try { const items = JSON.parse(localStorage.getItem(deadlineStorageKey) || "[]"); return Array.isArray(items) ? items : []; }
  catch { return []; }
}
// Replace an assignment with the same ID, then save the full list.
function saveDeadline(item) {
  const items = getSavedDeadlines().filter(saved => saved.id !== item.id);
  items.push(item);
  localStorage.setItem(deadlineStorageKey, JSON.stringify(items));
}

// DASHBOARD: get the form values, save the deadline, and show how urgent it is.
if (deadlineForm) {
  const assignmentInput = document.querySelector("#assignment-name");
  const dueDateInput = document.querySelector("#due-date");
  const dueTimeInput = document.querySelector("#due-time");
  const deadlineResult = document.querySelector("#deadline-result");

  deadlineForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const assignmentName = assignmentInput.value.trim();
    const dueDate = dueDateInput.value;
    const dueTime = dueTimeInput.value;
    if (!assignmentName || !dueDate || !dueTime) {
      deadlineResult.textContent = "Please enter an assignment name, due date, and due time.";
      deadlineResult.className = "result error";
      return;
    }

    // Build a local Date from the selected day and time to calculate time remaining.
    const [year, month, day] = dueDate.split("-").map(Number);
    const [hour, minute] = dueTime.split(":").map(Number);
    const deadline = new Date(year, month - 1, day, hour, minute);
    const now = new Date();
    const remainingMs = deadline.getTime() - now.getTime();
    // Save the name and due date for the calendar and browser reminders.
    const savedDeadline = { id: assignmentName + "|" + dueDate + "|" + dueTime, name: assignmentName, date: dueDate, time: dueTime, timestamp: deadline.getTime() };
    try {
      saveDeadline(savedDeadline);
      forgetReminderHistory(savedDeadline.id);
    } catch { /* Keep the checker usable if storage is unavailable. */ }
    const hoursLeft = Math.floor(remainingMs / 3600000);
    const daysLeft = Math.floor(hoursLeft / 24);
    const dueLabel = deadline.toLocaleString([], {
      weekday: "short", month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit"
    });

    // Display overdue, due soon (within 48 hours), or later deadlines differently.
    if (remainingMs < 0) {
      deadlineResult.textContent = assignmentName + " is overdue (deadline was " + dueLabel + ").";
      deadlineResult.className = "result error";
    } else if (remainingMs <= 48 * 3600000) {
      let remaining;
      if (hoursLeft >= 1) {
        const minutesLeft = Math.floor((remainingMs % 3600000) / 60000);
        remaining = hoursLeft + " hour" + (hoursLeft === 1 ? "" : "s") +
          (minutesLeft ? " and " + minutesLeft + " minute" + (minutesLeft === 1 ? "" : "s") : "");
      } else {
        const minutesLeft = Math.max(1, Math.ceil(remainingMs / 60000));
        remaining = minutesLeft + " minute" + (minutesLeft === 1 ? "" : "s");
      }
      deadlineResult.textContent = "Reminder: " + assignmentName + " is due in " + remaining + " (" + dueLabel + ").";
      deadlineResult.className = "result warning";
    } else {
      deadlineResult.textContent = assignmentName + " is due " + dueLabel + ". You have " + daysLeft + " days to prepare.";
      deadlineResult.className = "result success";
    }
  });
}

// OPTIONAL EVENT FORM: this code only runs if a page includes #event-form.
// These events use a separate localStorage key from assignment deadlines.
const eventForm = document.querySelector("#event-form");
if (eventForm) {
  const titleInput = document.querySelector("#event-title");
  const dateInput = document.querySelector("#event-date");
  const timeInput = document.querySelector("#event-time");
  const descriptionInput = document.querySelector("#event-description");
  const eventList = document.querySelector("#event-list");
  const emptyMessage = document.querySelector("#events-empty");
  const feedback = document.querySelector("#event-feedback");
  const storageKey = "studytrack-calendar-events";

  function readEvents() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  }
  function saveEvents(events) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(events));
      return true;
    } catch {
      feedback.textContent = "Could not save events in this browser. Check your browser storage settings.";
      return false;
    }
  }
  function renderEvents() {
    const events = readEvents().sort((a, b) => (a.date + "T" + a.time).localeCompare(b.date + "T" + b.time));
    eventList.replaceChildren();
    emptyMessage.hidden = events.length > 0;
    events.forEach((item) => {
      const li = document.createElement("li");
      li.className = "event-item";
      const details = document.createElement("div");
      const heading = document.createElement("h3");
      heading.textContent = item.title;
      const when = document.createElement("p");
      when.textContent = new Date(item.date + "T" + item.time).toLocaleString([], {
        weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
      });
      details.append(heading, when);
      if (item.description) {
        const notes = document.createElement("p");
        notes.className = "event-notes";
        notes.textContent = item.description;
        details.append(notes);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-event";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove " + item.title);
      remove.addEventListener("click", () => {
        if (saveEvents(readEvents().filter((savedEvent) => savedEvent.id !== item.id))) renderEvents();
      });
      li.append(details, remove);
      eventList.append(li);
    });
  }
  eventForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    const date = dateInput.value;
    const time = timeInput.value;
    if (!title || !date || !time) {
      feedback.textContent = "Please enter an event title, date, and time.";
      return;
    }
    const events = readEvents();
    events.push({
      id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random(),
      title, date, time, description: descriptionInput.value.trim()
    });
    if (saveEvents(events)) {
      eventForm.reset();
      feedback.textContent = "Event saved in this browser.";
      renderEvents();
    }
  });
  renderEvents();
}

// CALENDAR: add/delete browser-saved deadlines and refresh the month grid.
const notificationButton = document.querySelector("#notify");
const calendarStatus = document.querySelector("#demo-logs");
const savedDeadlinesList = document.querySelector("#saved-deadlines");
const deadlinesEmpty = document.querySelector("#deadlines-empty");
const clearDeadlinesButton = document.querySelector("#clear-deadlines");
let refreshAssignmentCalendar = () => {};
let clearDisplayedDeadline = () => {};
let jumpToSavedDeadline = () => {};

function renderSavedDeadlines() {
  if (!savedDeadlinesList) return;
  const deadlines = getSavedDeadlines().sort((a, b) => a.timestamp - b.timestamp);
  savedDeadlinesList.replaceChildren();
  deadlinesEmpty.hidden = deadlines.length > 0;
  if (clearDeadlinesButton) clearDeadlinesButton.disabled = deadlines.length === 0;
  deadlines.forEach(item => {
    const li = document.createElement("li");
    li.className = "event-item";
    const details = document.createElement("div");
    const linkButton = document.createElement("button");
    linkButton.type = "button";
    linkButton.className = "assignment-list-link";
    linkButton.textContent = item.name;
    linkButton.addEventListener("click", () => jumpToSavedDeadline(item));
    const when = document.createElement("p");
    when.textContent = new Date(item.timestamp).toLocaleString([], {
      weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
    });
    details.append(linkButton, when);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-event";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", "Delete " + item.name);
    remove.addEventListener("click", () => {
      if (!window.confirm('Delete "' + item.name + '" from your saved assignments?')) return;
      try {
        localStorage.setItem(deadlineStorageKey, JSON.stringify(getSavedDeadlines().filter(x => x.id !== item.id)));
        forgetReminderHistory(item.id);
        renderSavedDeadlines();
        clearDisplayedDeadline();
        refreshAssignmentCalendar();
      } catch {
        window.alert("Could not delete this assignment. Check browser storage settings.");
      }
    });
    li.append(details, remove);
    savedDeadlinesList.append(li);
  });
}
if (clearDeadlinesButton) {
  clearDeadlinesButton.addEventListener("click", () => {
    if (getSavedDeadlines().length === 0) return;
    if (!window.confirm("Delete ALL saved assignments from StudyTrack? This cannot be undone.")) return;
    try {
      localStorage.removeItem(deadlineStorageKey);
      localStorage.removeItem(reminderHistoryKey);
      renderSavedDeadlines();
      clearDisplayedDeadline();
      refreshAssignmentCalendar();
    } catch { window.alert("Could not clear assignments. Check browser storage settings."); }
  });
}
renderSavedDeadlines();
// BUILT-IN ASSIGNMENT CALENDAR: reads the same saved deadlines as the Dashboard.
// It is the only calendar displayed on the page.
const assignmentCalendarGrid = document.querySelector("#assignment-calendar-grid");
if (assignmentCalendarGrid) {
  const monthLabel = document.querySelector("#assignment-calendar-month");
  const selection = document.querySelector("#assignment-calendar-selection");
  const currentMonth = new Date();
  let displayYear = currentMonth.getFullYear();
  let displayMonth = currentMonth.getMonth();
  const selectedClass = "assignment-date-selected";

  // Convert each deadline into a YYYY-MM-DD key so it can be placed in a day cell.
  function deadlineDateKey(item) {
    if (typeof item.date === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(item.date)) return item.date;
    const date = new Date(item.timestamp);
    if (Number.isNaN(date.getTime())) return "";
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  // Show the selected assignment name and its due date beneath the month grid.
  function displayDeadline(item) {
    const parsedDate = new Date(item.timestamp);
    const when = Number.isNaN(parsedDate.getTime())
      ? item.date + (item.time ? " at " + item.time : "")
      : parsedDate.toLocaleString([], {weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit"});
    selection.textContent = item.name + " — due " + when;
  }

  // Build the month grid: weekday headings, blank leading cells, then numbered days.
  // Group assignments by due date, and add one clickable button for each assignment.
  function renderAssignmentCalendar() {
    const firstWeekday = new Date(displayYear, displayMonth, 1).getDay();
    const daysInMonth = new Date(displayYear, displayMonth + 1, 0).getDate();
    const deadlinesByDate = new Map();
    getSavedDeadlines().forEach(item => {
      const date = deadlineDateKey(item);
      if (!date || !item.name) return;
      if (!deadlinesByDate.has(date)) deadlinesByDate.set(date, []);
      deadlinesByDate.get(date).push(item);
    });
    monthLabel.textContent = new Date(displayYear, displayMonth, 1).toLocaleString([], {month: "long", year: "numeric"});
    assignmentCalendarGrid.replaceChildren();
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(day => {
      const heading = document.createElement("div");
      heading.className = "assignment-weekday";
      heading.textContent = day;
      assignmentCalendarGrid.append(heading);
    });
    for (let i = 0; i < firstWeekday; i++) {
      const blank = document.createElement("div");
      blank.className = "assignment-day assignment-day-empty";
      blank.setAttribute("aria-hidden", "true");
      assignmentCalendarGrid.append(blank);
    }
    const todayKey = deadlineDateKey({timestamp: Date.now()});
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = [displayYear, String(displayMonth + 1).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
      const cell = document.createElement("div");
      cell.className = "assignment-day";
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", dateKey);
      if (dateKey === todayKey) cell.classList.add("assignment-day-today");
      const number = document.createElement("span");
      number.className = "assignment-day-number";
      number.textContent = String(day);
      cell.append(number);
      const dayDeadlines = (deadlinesByDate.get(dateKey) || []).sort((a, b) => Number(a.timestamp) - Number(b.timestamp));
      dayDeadlines.forEach(item => {
        const assignment = document.createElement("button");
        assignment.type = "button";
        assignment.className = "assignment-calendar-event";
        assignment.textContent = item.name;
        assignment.title = item.name + (item.time ? " — due " + item.time : "");
        // Clicking the assignment highlights it and displays its deadline.
        assignment.addEventListener("click", () => {
          assignmentCalendarGrid.querySelectorAll("." + selectedClass).forEach(selected => selected.classList.remove(selectedClass));
          assignment.classList.add(selectedClass);
          displayDeadline(item);
        });
        cell.append(assignment);
      });
      assignmentCalendarGrid.append(cell);
    }
  }

  // When a name in the saved-deadlines list is clicked, open its month and scroll to the calendar.
  function jumpToDeadline(item) {
    const dateKey = deadlineDateKey(item);
    if (!dateKey) return;
    const [year, month] = dateKey.split("-").map(Number);
    displayYear = year;
    displayMonth = month - 1;
    renderAssignmentCalendar();
    displayDeadline(item);
    document.querySelector(".assignment-calendar").scrollIntoView({behavior: "smooth", block: "start"});
  }

  jumpToSavedDeadline = jumpToDeadline;
  refreshAssignmentCalendar = renderAssignmentCalendar;
  clearDisplayedDeadline = () => {
    selection.textContent = "Select an assignment to see its deadline.";
  };

  // The arrows change months; Today jumps back to the current month.
  document.querySelector("#assignment-calendar-prev").addEventListener("click", () => {
    const previous = new Date(displayYear, displayMonth - 1, 1);
    displayYear = previous.getFullYear();
    displayMonth = previous.getMonth();
    renderAssignmentCalendar();
  });
  document.querySelector("#assignment-calendar-next").addEventListener("click", () => {
    const next = new Date(displayYear, displayMonth + 1, 1);
    displayYear = next.getFullYear();
    displayMonth = next.getMonth();
    renderAssignmentCalendar();
  });
  document.querySelector("#assignment-calendar-today").addEventListener("click", () => {
    const now = new Date();
    displayYear = now.getFullYear();
    displayMonth = now.getMonth();
    renderAssignmentCalendar();
  });
  renderAssignmentCalendar();
}

// REMINDER SETTINGS: frequency is chosen on Dashboard and shared with Calendar.
const reminderFrequencySelect = document.querySelector("#reminder-frequency");
const reminderFrequencyStatus = document.querySelector("#reminder-frequency-status");
function syncReminderFrequencyDisplay() {
  const choice = readReminderOption();
  if (reminderFrequencySelect) reminderFrequencySelect.value = choice.value;
}
syncReminderFrequencyDisplay();
if (reminderFrequencySelect) {
  reminderFrequencySelect.addEventListener("change", () => {
    const value = reminderFrequencySelect.value;
    if (!reminderOptions[value]) return;
    try {
      localStorage.setItem(reminderFrequencyKey, value);
      reminderFrequencyStatus.textContent = "Saved: " + reminderOptions[value].label + ".";
    } catch {
      reminderFrequencyStatus.textContent = "Could not save this setting. Check your browser's storage permissions.";
    }
    syncReminderFrequencyDisplay();
    if (typeof updateReminderControl === "function") updateReminderControl();
  });
}

// Windows/browser notification test. This checks site permission independently of
// whether assignment reminders are enabled, making troubleshooting easier.
const notificationTestButton = document.querySelector("#test-notification");
const notificationTestResult = document.querySelector("#notification-test-result");
if (notificationTestButton && notificationTestResult) {
  notificationTestButton.addEventListener("click", async () => {
    function explain(message) { notificationTestResult.textContent = message; }
    if (!window.isSecureContext) {
      explain("Browser notifications require a secure website (HTTPS or localhost). If you opened Home_Page.html as a file, try running StudyTrack on a local web server or HTTPS website.");
      return;
    }
    if (!("Notification" in window)) {
      explain("This browser does not support desktop notifications here. Try opening StudyTrack in a browser that supports notifications.");
      return;
    }
    if (Notification.permission === "denied") {
      explain("Notifications are BLOCKED for this page. Allow them in your browser's site settings, then test again.");
      return;
    }
    try {
      if (Notification.permission !== "granted") {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          explain("Permission was not granted. Allow notifications in the browser's site settings, then test again.");
          return;
        }
      }
      new Notification("StudyTrack test notification", {
        body: "If you see this Windows pop-up, StudyTrack is allowed to send notifications.",
        tag: "studytrack-test-" + Date.now()
      });
      explain("Test notification requested. If no pop-up appears, check Windows Settings > System > Notifications, your browser's banner permissions, and Do not disturb. This test does not turn on assignment reminders.");
    } catch (error) {
      explain("The browser could not display a notification: " + (error && error.message ? error.message : "Unknown error") + ". Try HTTPS or localhost and check browser site permissions.");
    }
  });
}

// Reminder controls belong to Dashboard. Notifications can still run on Calendar.
if (notificationButton || document.querySelector(".calendar-page")) {
  let remindersEnabled = false;
  try { remindersEnabled = localStorage.getItem(reminderStorageKey) === "true"; } catch {}
  // This in-memory backup prevents repeat pop-ups if browser storage is unavailable.
  const notifiedThisPage = new Map();

  function updateReminderControl(message) {
    if (notificationButton) {
      notificationButton.textContent = remindersEnabled ? "Turn reminders off" : "Turn reminders on";
      notificationButton.setAttribute("aria-pressed", String(remindersEnabled));
    }
    if (calendarStatus) {
      calendarStatus.textContent = message || (remindersEnabled
        ? "Reminders are on — " + readReminderOption().label + ". Keep this page open for pop-up notifications."
        : "Reminders are off.");
    }
  }

  // Respect the selected interval, and don't notify after an assignment is due.
  // Notification history is saved to avoid duplicates when the page reloads.
  function checkDueReminders() {
    if (!remindersEnabled || !("Notification" in window) || Notification.permission !== "granted") return;
    const now = Date.now();
    const option = readReminderOption();
    const assignments = getSavedDeadlines();
    const history = readReminderHistory();
    let changed = false;
    const activeIds = new Set(assignments.map(item => item.id));
    // Remove stale entries when assignments have been deleted or cleared.
    for (const id of Object.keys(history)) {
      if (!activeIds.has(id)) { delete history[id]; changed = true; }
    }
    for (const item of assignments) {
      const due = Number(item.timestamp);
      if (!Number.isFinite(due) || typeof item.name !== "string") continue;
      const remaining = due - now;
      if (remaining <= 0 || remaining > option.windowMinutes * 60000) continue;
      const savedTime = Number(history[item.id]) || 0;
      const lastTime = Math.max(savedTime, notifiedThisPage.get(item.id) || 0);
      const intervalMs = option.intervalMinutes * 60000;
      if (lastTime && (intervalMs === 0 || now - lastTime < intervalMs)) continue;
      try {
        new Notification("Upcoming deadline: " + item.name, {
          body: "Due " + new Date(due).toLocaleString(),
          tag: "studytrack-" + item.id
        });
        notifiedThisPage.set(item.id, now);
        history[item.id] = now;
        changed = true;
      } catch {
        if (calendarStatus) calendarStatus.textContent = "Could not show a notification. Check your browser and computer notification settings.";
      }
    }
    if (changed) {
      try { localStorage.setItem(reminderHistoryKey, JSON.stringify(history)); } catch {}
    }
  }

  updateReminderControl();
  // Ask permission in response to a user click; store the on/off setting for both pages.
  if (notificationButton) notificationButton.addEventListener("click", async () => {
    if (remindersEnabled) {
      remindersEnabled = false;
      try { localStorage.setItem(reminderStorageKey, "false"); } catch {}
      updateReminderControl("Reminders are off.");
      return;
    }
    if (!("Notification" in window)) {
      updateReminderControl("This browser does not support desktop notifications.");
      return;
    }
    if (Notification.permission === "denied") {
      updateReminderControl("Notifications are blocked by your browser. Allow them in the site's browser settings.");
      return;
    }
    if (!window.isSecureContext) {
      updateReminderControl("Browser notifications require HTTPS or localhost. If you opened an HTML file directly, run StudyTrack through a local server or a secure website.");
      return;
    }
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        updateReminderControl("Notification permission was not granted. Allow notifications in browser settings.");
        return;
      }
    }
    remindersEnabled = true;
    try { localStorage.setItem(reminderStorageKey, "true"); } catch {}
    updateReminderControl();
    checkDueReminders();
  });

  // Changes made in another tab are reflected here.
  window.addEventListener("storage", event => {
    if (event.key === reminderFrequencyKey) {
      syncReminderFrequencyDisplay();
      updateReminderControl();
    } else if (event.key === reminderStorageKey) {
      remindersEnabled = event.newValue === "true";
      updateReminderControl();
    }
  });
  checkDueReminders();
  setInterval(checkDueReminders, 30000);
}

