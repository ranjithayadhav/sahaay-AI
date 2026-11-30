const $ = id => document.getElementById(id), input = $('input'), mic = $('micBtn');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let contacts = load('contacts', {}), reminders = load('reminders', []), size = load('size', 18), history = [], pending = null, busy = false;
function font() { document.documentElement.style.fontSize = size + 'px'; save('size', size) } font(); document.body.classList.toggle('contrast', load('contrast', false));
function speak(t) { if (!window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = $('lang').value; u.rate = .9; speechSynthesis.speak(u) }
function reply(t) { $('reply').textContent = t; speak(t); return t }

const SR = window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let rec;
let wanted = false;
let active = false;
let starting = false;
let timer;
let base = '';
let latest = '';

function stop() {
    wanted = false;
    clearTimeout(timer);

    mic.setAttribute('aria-pressed', 'false');

    if (rec && (active || starting)) {
        try {
            rec.stop();
        } catch (error) {
            console.log(error);
        }
    }

    $('status').textContent = 'Ready';
}

function restart() {
    clearTimeout(timer);

    if (wanted) {
        timer = setTimeout(() => {
            if (wanted && !active && !starting) {
                start();
            }
        }, 500);
    }
}

if (SR) {
    rec = new SR();

    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
        active = true;
        starting = false;

        $('status').textContent =
            'Listening... tap microphone to stop';
    };

    rec.onresult = e => {
        latest = Array.from(e.results)
            .map(result => result[0].transcript)
            .join(' ');

        input.value = (base + ' ' + latest).trim();
    };

    rec.onend = () => {
        active = false;
        starting = false;

        base = input.value;
        latest = '';

        if (wanted) {
            $('status').textContent =
                'Reconnecting microphone...';

            restart();
        } else {
            $('status').textContent = 'Ready';
        }
    };

    rec.onerror = e => {
        console.log('Speech error:', e.error);

        if (
            e.error === 'no-speech' ||
            e.error === 'network' ||
            e.error === 'aborted'
        ) {
            return;
        }

        wanted = false;
        clearTimeout(timer);

        mic.setAttribute('aria-pressed', 'false');

        $('status').textContent =
            'Microphone error: ' + e.error;
    };

} else {
    mic.disabled = true;

    $('status').textContent =
        'Voice unavailable. Please type instead.';
}

function start() {
    if (!rec || active || starting || !wanted) return;

    try {
        starting = true;
        rec.lang = $('lang').value;
        rec.start();

    } catch (error) {
        starting = false;
        console.log(error);
        restart();
    }
}

mic.onclick = () => {

    if (wanted) {
        stop();
        return;
    }

    if (active || starting) return;

    if (window.speechSynthesis) {
        speechSynthesis.cancel();
    }

    base = '';
    latest = '';
    input.value = '';

    wanted = true;

    mic.setAttribute('aria-pressed', 'true');

    start();
};

$('repeat').onclick = () => { stop(); speak($('reply').textContent) }; $('stop').onclick = () => speechSynthesis.cancel();

function render() {

    const contactList = $('contacts');
    const reminderList = $('reminders');

    contactList.replaceChildren();
    reminderList.replaceChildren();

    // CONTACT MANAGEMENT

    for (const [name, phone] of Object.entries(contacts)) {

        const row = document.createElement('p');

        row.textContent = name + ' — ' + phone + ' ';

        // Edit contact
        const edit = document.createElement('button');
        edit.textContent = 'Edit';

        edit.onclick = () => {

            const value = prompt(
                'Enter new phone number with country code:',
                phone
            );

            if (value === null) return;

            const newPhone = value.replace(/[\s()-]/g, '');

            if (!/^\+?[0-9]{8,15}$/.test(newPhone)) {
                return reply('Invalid phone number.');
            }

            contacts[name] = newPhone;

            save('contacts', contacts);
            render();

            reply('Contact updated successfully.');
        };

        // Delete contact
        const del = document.createElement('button');
        del.textContent = 'Delete';

        del.onclick = () => {

            if (!confirm('Delete contact ' + name + '?')) {
                return;
            }

            delete contacts[name];

            save('contacts', contacts);
            render();

            reply('Contact deleted.');
        };

        row.append(edit, del);
        contactList.append(row);
    }

    // REMINDER MANAGEMENT

    reminders.forEach((reminder, index) => {

        const row = document.createElement('p');

        const status = reminder.done
            ? 'Completed'
            : reminder.alerted
                ? 'Alerted'
                : 'Pending';

        row.textContent =
            reminder.title + ' — ' +
            new Date(reminder.at).toLocaleString() +
            ' — ' + status + ' ';

        // Edit reminder
        const edit = document.createElement('button');
        edit.textContent = 'Edit';

        edit.onclick = () => {

            const title = prompt(
                'Enter reminder title:',
                reminder.title
            );

            if (!title || !title.trim()) return;

            const time = prompt(
                'Enter new time, e.g. tomorrow at 10 AM'
            );

            if (!time) return;

            const date = dateParse(time);

            if (!date || isNaN(+date) || +date <= Date.now()) {
                return reply('Please enter a valid future time.');
            }

            reminder.title = title.trim();
            reminder.at = +date;
            reminder.done = false;
            reminder.alerted = false;

            save('reminders', reminders);
            render();

            reply('Reminder updated successfully.');
        };

        // Complete reminder
        const complete = document.createElement('button');

        complete.textContent = 'Complete';
        complete.disabled = reminder.done;

        complete.onclick = () => {

            reminder.done = true;

            save('reminders', reminders);
            render();

            reply('Reminder marked as completed.');
        };

        // Delete reminder
        const del = document.createElement('button');
        del.textContent = 'Delete';

        del.onclick = () => {

            if (!confirm('Delete this reminder?')) return;

            reminders.splice(index, 1);

            save('reminders', reminders);
            render();

            reply('Reminder deleted.');
        };

        row.append(edit, complete, del);
        reminderList.append(row);
    });
}

render();

$('contact').onsubmit = e => { e.preventDefault(); const n = $('name').value.trim().toLowerCase(), p = $('phone').value.replace(/[\s()-]/g, ''); if (!/^\+?[0-9]{8,15}$/.test(p)) return reply('Enter a valid phone number with country code.'); contacts[n] = p; save('contacts', contacts); render(); e.target.reset(); reply('Contact saved.') };
function confirmAction(label, fn) { pending = fn; const a = $('action'); a.replaceChildren(); const b = document.createElement('button'); b.textContent = 'Confirm: ' + label; b.onclick = () => { const f = pending; pending = null; a.replaceChildren(); if (f) f() }; const c = document.createElement('button'); c.textContent = 'Cancel'; c.onclick = () => { pending = null; a.replaceChildren(); reply('Cancelled.') }; a.append(b, c); return reply('Please confirm: ' + label) }
function link(url, label) { const a = document.createElement('a'); a.href = url; a.className = 'action'; a.textContent = label; a.target = '_blank'; a.rel = 'noopener noreferrer'; $('action').replaceChildren(a); reply('Ready. Select the link to continue in the other application.') }
function dateParse(s) { let m = s.match(/(\d{4}-\d\d-\d\d)\s+(\d\d:\d\d)/); if (m) return new Date(m[1] + 'T' + m[2]); m = s.match(/\b(today|tomorrow)\s+at\s+(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i); if (!m) return null; let h = +m[2], min = +(m[3] || 0); if (h < 1 || h > 12 || min > 59) return null; let d = new Date(); if (m[1].toLowerCase() === 'tomorrow') d.setDate(d.getDate() + 1); d.setHours(h % 12 + (m[4].toLowerCase() === 'pm' ? 12 : 0), min, 0, 0); return d }
const apps = {
    youtube: 'https://youtube.com',
    whatsapp: 'https://web.whatsapp.com',
    gmail: 'https://mail.google.com',
    email: 'https://mail.google.com',
    maps: 'https://maps.google.com',
    'google maps': 'https://maps.google.com',
    calendar: 'https://calendar.google.com',
    google: 'https://google.com',
    instagram: 'https://instagram.com',
    facebook: 'https://facebook.com',
    telegram: 'https://web.telegram.org',
    wikipedia: 'https://wikipedia.org',
    drive: 'https://drive.google.com',
    'google drive': 'https://drive.google.com',
    photos: 'https://photos.google.com',
    'google photos': 'https://photos.google.com',
    news: 'https://news.google.com',
    weather: 'https://www.google.com/search?q=weather'
};
function execute(raw) {
    let t = raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .replace(/^(please|can you|could you)\s+/i, "")
    .trim();

let s = t.toLowerCase(), m; if (/^(yes|confirm)$/.test(s) && pending) { $('action').querySelector('button')?.click(); return $('reply').textContent } if (/^(no|cancel)$/.test(s)) { pending = null; $('action').replaceChildren(); return reply('Cancelled.') } pending = null; $('action').replaceChildren(); if (/increase.*(font|text)|bigger|letters.*small/.test(s)) { size = Math.min(32, size + 3); font(); return reply('Text size increased.') } if (/decrease.*(font|text)|smaller/.test(s)) { size = Math.max(14, size - 3); font(); return reply('Text size decreased.') } if (/high contrast|normal contrast/.test(s)) { let v = s.includes('high'); document.body.classList.toggle('contrast', v); save('contrast', v); return reply('Contrast updated.') } if (m = t.match(/^call\s+(.+)/i)) {

        const name = m[1]
            .replace(/^my\s+/i, "")
            .replace(/[.!?]+$/, "")
            .trim()
            .toLowerCase();

        const phone = contacts[name];

        if (!phone) {
            return reply(
                "I could not find " + name +
                ". Please save the contact first."
            );
        }

        return confirmAction(
            "Call " + name,
            () => link(
                "tel:" + phone,
                "Open phone dialler"
            )
        );
    }
if (m = t.match(/^(?:send\s+)?(whatsapp|sms)(?:\s+message)?(?:\s+to)?\s+(.+?)\s+saying\s+(.+)/i)) {

    const channel = m[1].toLowerCase();

    const name = m[2]
        .replace(/^my\s+/i, "")
        .trim()
        .toLowerCase();

    const message = m[3].trim();

    const phone = contacts[name];

    if (!phone) {
        return reply(
            "I could not find " + name +
            ". Please save the contact first."
        );
    }

    if (!message) {
        return reply(
            "What message would you like to send?"
        );
    }

    const url = channel === "sms"
        ? "sms:" + phone +
          "?body=" + encodeURIComponent(message)
        : "https://wa.me/" +
          phone.replace(/\D/g, "") +
          "?text=" + encodeURIComponent(message);

    return confirmAction(
        "Send " + channel +
        " message to " + name +
        ": " + message,

        () => link(
            url,
            channel === "sms"
                ? "Open SMS composer"
                : "Open WhatsApp composer"
        )
    );
}
 
if (m = s.match(/^(?:open|launch|start|go to)\s+(.+)/i)) {

    const appName = m[1]
        .replace(/[.!?]+$/, "")
        .replace(/\s+(app|website)$/, "")
        .trim()
        .toLowerCase();

    if (!Object.hasOwn(apps, appName)) {
        return reply(
            "Sorry, " + appName +
            " is not supported yet."
        );
    }

    link(
        apps[appName],
        "Open " + appName
    );

    return reply(
        appName + " is ready to open. Select the link."
    );
}

    // CALENDAR AND REMINDER MANAGEMENT

    if (/^(remind|calendar|add|schedule|create|book)\b/i.test(t)) {

        const d = dateParse(t);

        if (!d || isNaN(+d) || +d <= Date.now()) {
            return reply(
                "Please provide a future date and time. " +
                "For example, tomorrow at 10 AM."
            );
        }

        const title = t
            .replace(/^(remind me to|remind me|remind|calendar|add|schedule|create|book)\s*/i, "")
            .replace(/^(a calendar event for|a calendar event|a meeting|an event)\s*/i, "")
            .split(/\s+(?:today|tomorrow|(?:at\s+)?\d{4}-)/i)[0]
            .trim() || "Event";

        return confirmAction(
            title + " at " + d.toLocaleString(),

            () => {

                // CREATE REMINDER
                if (/^remind/i.test(t)) {

                    reminders.push({
                        title: title,
                        at: +d,
                        done: false,
                        alerted: false
                    });

                    save("reminders", reminders);

                    render();

                    reply("Reminder saved successfully.");

                } else {

                    // GOOGLE CALENDAR

                    const stamp = x => x.toISOString()
                        .replace(/[-:]/g, "")
                        .replace(/\.\d{3}/, "");

                    const startTime = stamp(d);

                    const endTime = stamp(
                        new Date(+d + 3600000)
                    );

                    const calendarURL =
                        "https://calendar.google.com/calendar/render" +
                        "?action=TEMPLATE" +
                        "&text=" + encodeURIComponent(title) +
                        "&dates=" + startTime + "/" + endTime +
                        "&details=" + encodeURIComponent(
                            "Created using Sahaay AI"
                        );

                    link(
                        calendarURL,
                        "Open Google Calendar"
                    );
                }
            }
        );
    }
 
if (/^read\s/i.test(t)) { if (/whatsapp|sms|latest message/i.test(t)) return reply('I cannot access private messages. Paste the text here.'); return reply(t.slice(5)) } if (/\btime\b/.test(s)) return reply('The time is ' + new Date().toLocaleTimeString()); if (/\bdate\b|what day/.test(s)) return reply('Today is ' + new Date().toLocaleDateString()); if (/^(hi|hello|hey)[!.]?$/.test(s)) return reply('Hello! How can I help?'); return null
}
$('ask').onclick = async () => { if (busy) return; stop(); let t = input.value.trim(); if (!t) return reply('Please speak or type a command.'); busy = true; $('ask').disabled = true; try { let answer = execute(t); if (!answer) { $('status').textContent = 'Understanding…'; let r = await fetch('/api/intent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t, history, language: $('lang').value }) }); let j = await r.json(); answer = (typeof j.command === 'string' && j.command ? execute(j.command) : null) || reply(j.mode === 'ai' && typeof j.reply === 'string' ? j.reply : 'I could not understand that request in local mode. Try a command from the examples.') } history.push({ role: 'user', content: t }, { role: 'assistant', content: answer }); history = history.slice(-8) } catch { reply('Assistant unavailable. Please try again.') } finally { busy = false; $('ask').disabled = false; $('status').textContent = 'Ready' } };
$('notify').onclick = async () => { if (!('Notification' in window)) return reply('Notifications unavailable.'); reply('Notification permission: ' + await Notification.requestPermission()) }; 
setInterval(() => {

    const now = Date.now();

    for (const reminder of reminders) {

        if (
            !reminder.done &&
            !reminder.alerted &&
            reminder.at <= now
        ) {

            reminder.alerted = true;

            save('reminders', reminders);

            const message =
                "Reminder! It is time to " +
                reminder.title;

            // Desktop notification
            if (
                'Notification' in window &&
                Notification.permission === 'granted'
            ) {
                try {
                    new Notification("Sahaay AI Reminder", {
                        body: reminder.title
                    });
                } catch (error) {
                    console.log(error);
                }
            }

            // Voice announcement
            if (!wanted && !active) {
                reply(message);
            } else {
                $('status').textContent = message;
            }

            render();
        }
    }

}, 1000);
