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
    try { saveDeadline(savedDeadline); } catch { /* Keep the checker usable if storage is unavailable. */ }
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

// DESKTOP REMINDERS: run only on the Calendar page.
// The browser must support notifications and the user must grant permission.
if (notificationButton && calendarStatus) {
  let remindersEnabled = localStorage.getItem(reminderStorageKey) === "true";
  // Prevent repeat popups for the same assignment during this page visit.
  const notified = new Set();

  function updateReminderControl(message) {
    notificationButton.textContent = remindersEnabled ? "Turn reminders off" : "Turn reminders on";
    notificationButton.setAttribute("aria-pressed", String(remindersEnabled));
    calendarStatus.textContent = message || (remindersEnabled
      ? "Reminders are on. Keep this calendar open to receive pop-up notifications."
      : "Reminders are off.");
  }

  // Notify when an assignment is due within the next 15 minutes (not after it is due).
  function checkDueReminders() {
    if (!remindersEnabled || !("Notification" in window) || Notification.permission !== "granted") return;
    const now = Date.now();
    getSavedDeadlines().forEach(item => {
      const remaining = item.timestamp - now;
      if (!notified.has(item.id) && remaining > 0 && remaining <= 15 * 60 * 1000) {
        try {
          new Notification("Upcoming deadline: " + item.name, {
            body: "Due " + new Date(item.timestamp).toLocaleString(),
            tag: "studytrack-" + item.id
          });
          notified.add(item.id);
        } catch (error) {
          calendarStatus.textContent = "Could not show a notification. Check your browser and computer notification settings.";
        }
      }
    });
  }

  updateReminderControl();
  // Turning reminders on asks permission from the browser if needed.
  // Turning them off saves the disabled setting to localStorage.
  notificationButton.addEventListener("click", async () => {
    if (remindersEnabled) {
      remindersEnabled = false;
      localStorage.setItem(reminderStorageKey, "false");
      updateReminderControl("Reminders are off.");
      return;
    }

    if (!("Notification" in window)) {
      updateReminderControl("This browser does not support desktop notifications.");
      return;
    }
    if (Notification.permission === "denied") {
      updateReminderControl("Notifications are blocked by your browser. Allow them in this site's browser settings, then click Turn reminders on.");
      return;
    }
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        updateReminderControl("Notification permission was not granted. Allow notifications in browser settings to turn reminders on.");
        return;
      }
    }

    remindersEnabled = true;
    localStorage.setItem(reminderStorageKey, "true");
    updateReminderControl("Reminders are on. Keep this calendar open to receive pop-up notifications.");
    checkDueReminders();
  });

  // Check immediately, then every 30 seconds WHILE THIS PAGE IS OPEN.
  // Closing the page stops checks: background push would require a server and service worker.
  checkDueReminders();
  setInterval(checkDueReminders, 30000);
}

// Hide the reminder status without changing whether notifications are enabled.
const dismissReminderStatus = document.querySelector("#dismiss-reminder-status");
if (dismissReminderStatus && calendarStatus) {
  dismissReminderStatus.addEventListener("click", () => {
    calendarStatus.hidden = true;
    dismissReminderStatus.hidden = true;
  });
  if (notificationButton) notificationButton.addEventListener("click", () => {
    calendarStatus.hidden = false;
    dismissReminderStatus.hidden = false;
  });
}
