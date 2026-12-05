const msg = document.getElementById('msg');
const FIELDS = ['name', 'email', 'phone', 'college', 'category', 'title', 'description'];
const COLORS = ['#6c5ce7', '#ff6b6b', '#1fb5a5', '#f39c12', '#e84393', '#0984e3'];
let allIdeas = [];
let activeCategory = 'All';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/* ----- Bulb lights up as the form fills ----- */
function updateBulb() {
  const filled = FIELDS.filter(id => document.getElementById(id).value.trim() !== '').length;
  document.getElementById('glow').style.opacity = filled / FIELDS.length;
  document.getElementById('bulb').classList.toggle('on', filled === FIELDS.length);
  document.getElementById('meter').innerHTML = `<b>${filled} of ${FIELDS.length}</b> details filled`;
}
FIELDS.forEach(id => document.getElementById(id).addEventListener('input', () => {
  updateBulb();
  if (id === 'description') {
    document.getElementById('count').textContent = `${document.getElementById(id).value.length}/500`;
  }
}));

/* ----- Toast ----- */
function showToast(text) {
  const t = document.getElementById('toast');
  t.textContent = text;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

/* ----- Categories ----- */
async function loadCategories() {
  const res = await fetch('/categories');
  const cats = await res.json();
  document.getElementById('category').innerHTML =
    cats.map(c => `<option value="${c.category_id}">${escapeHtml(c.category_name)}</option>`).join('');
  document.getElementById('chips').innerHTML =
    ['All', ...cats.map(c => c.category_name)]
      .map(n => `<button class="chip${n === 'All' ? ' active' : ''}" data-cat="${escapeHtml(n)}">${escapeHtml(n)}</button>`)
      .join('');
  document.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
    activeCategory = chip.dataset.cat;
    document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === chip));
    renderIdeas();
  }));
  updateBulb();
}

/* ----- Ideas wall ----- */
function colorFor(name) {
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return COLORS[sum % COLORS.length];
}

function renderIdeas() {
  const list = activeCategory === 'All' ? allIdeas : allIdeas.filter(i => i.category_name === activeCategory);
  document.getElementById('ideas').innerHTML = list.length
    ? list.map(i => `
      <article class="idea" style="--accent:${colorFor(i.category_name)}">
        <span class="tag">${escapeHtml(i.category_name)}</span>
        <h3>${escapeHtml(i.title)}</h3>
        <p>${escapeHtml(i.description)}</p>
        <div class="who">
          <span class="avatar">${escapeHtml(i.name.charAt(0).toUpperCase())}</span>
          <span>${escapeHtml(i.name)}, ${escapeHtml(i.college)}</span>
          <span class="status st-${escapeHtml(i.status).toLowerCase()}">${escapeHtml(i.status)}</span>
        </div>
      </article>`).join('')
    : '<div class="empty">No ideas here yet. Be the first to share one!</div>';
}

async function loadIdeas() {
  const res = await fetch('/ideas');
  allIdeas = await res.json();
  renderIdeas();
}

/* ----- Submit ----- */
document.getElementById('submitBtn').addEventListener('click', async () => {
  const btn = document.getElementById('submitBtn');
  const data = {
    name: document.getElementById('name').value.trim(),
    email: document.getElementById('email').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    college: document.getElementById('college').value.trim(),
    category_id: document.getElementById('category').value,
    title: document.getElementById('title').value.trim(),
    description: document.getElementById('description').value.trim()
  };

  btn.disabled = true;
  try {
    const res = await fetch('/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    msg.className = res.ok ? 'ok' : 'err';
    msg.textContent = result.message || result.error;
    if (res.ok) {
      ['name', 'email', 'phone', 'college', 'title', 'description']
        .forEach(id => document.getElementById(id).value = '');
      document.getElementById('count').textContent = '0/500';
      updateBulb();
      showToast('Idea submitted. It is on the wall!');
      loadIdeas();
    }
  } catch (e) {
    msg.className = 'err';
    msg.textContent = 'Server not reachable. Is it running on port 3000?';
  }
  btn.disabled = false;
});

loadCategories();
loadIdeas();
