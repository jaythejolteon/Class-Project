const deadlineForm = document.querySelector("#deadline-form");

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

const deadlineStorageKey = "studytrack-assignment-deadlines";
const reminderStorageKey = "studytrack-reminders-enabled";

function getSavedDeadlines() {
  try { const items = JSON.parse(localStorage.getItem(deadlineStorageKey) || "[]"); return Array.isArray(items) ? items : []; }
  catch { return []; }
}
function saveDeadline(item) {
  const items = getSavedDeadlines().filter(saved => saved.id !== item.id);
  items.push(item);
  localStorage.setItem(deadlineStorageKey, JSON.stringify(items));
}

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

    const [year, month, day] = dueDate.split("-").map(Number);
    const [hour, minute] = dueTime.split(":").map(Number);
    const deadline = new Date(year, month - 1, day, hour, minute);
    const now = new Date();
    const remainingMs = deadline.getTime() - now.getTime();
    const savedDeadline = { id: assignmentName + "|" + dueDate + "|" + dueTime, name: assignmentName, date: dueDate, time: dueTime, timestamp: deadline.getTime() };
    try { saveDeadline(savedDeadline); } catch { /* Keep the checker usable if storage is unavailable. */ }
    const hoursLeft = Math.floor(remainingMs / 3600000);
    const daysLeft = Math.floor(hoursLeft / 24);
    const dueLabel = deadline.toLocaleString([], {
      weekday: "short", month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit"
    });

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

// Calendar events are saved in this browser using localStorage.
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

const notificationButton = document.querySelector("#notify");
const calendarStatus = document.querySelector("#demo-logs");
const savedDeadlinesList = document.querySelector("#saved-deadlines");
const deadlinesEmpty = document.querySelector("#deadlines-empty");
if (savedDeadlinesList) {
  const deadlines = getSavedDeadlines().sort((a, b) => a.timestamp - b.timestamp);
  deadlinesEmpty.hidden = deadlines.length > 0;
  deadlines.forEach(item => {
    const li = document.createElement("li");
    li.className = "event-item";
    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = item.name;
    const when = document.createElement("p");
    when.textContent = new Date(item.timestamp).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    details.append(title, when);
    li.append(details);
    savedDeadlinesList.append(li);
  });
}
if (notificationButton && calendarStatus) {
  let remindersEnabled = localStorage.getItem(reminderStorageKey) === "true";
  const notified = new Set();

  function updateReminderControl(message) {
    notificationButton.textContent = remindersEnabled ? "Turn reminders off" : "Turn reminders on";
    notificationButton.setAttribute("aria-pressed", String(remindersEnabled));
    calendarStatus.textContent = message || (remindersEnabled
      ? "Reminders are on. Keep this calendar open to receive pop-up notifications."
      : "Reminders are off.");
  }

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

  // Notifications are checked while the Calendar page is open.
  checkDueReminders();
  setInterval(checkDueReminders, 30000);
}
