(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('form');
  const textEl = $('text');
  const fileEl = $('file');
  const checkBtn = $('check');
  const errorEl = $('error');
  const card = $('result');

  const COLORS = { 'LIKELY SCAM': 'red', UNSURE: 'amber', 'LOOKS SAFE': 'green' };
  const MAX_WIDTH = 1280;

  let imageData = null;
  let last = null;

  const lang = () => form.querySelector('input[name="lang"]:checked').value;

  function showError(msg) {
    errorEl.textContent = msg || '';
    errorEl.hidden = !msg;
  }

  // ---- screenshot: shrink in the browser to save mobile data ----
  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, MAX_WIDTH / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('We could not open that picture. Try another one.'));
      };
      img.src = url;
    });
  }

  function clearImage() {
    imageData = null;
    fileEl.value = '';
    $('file-info').hidden = true;
  }

  $('upload').addEventListener('click', () => fileEl.click());
  $('file-clear').addEventListener('click', clearImage);
  fileEl.addEventListener('change', async () => {
    const file = fileEl.files[0];
    if (!file) return;
    showError('');
    try {
      imageData = await shrinkImage(file);
      $('file-name').textContent = `Picture ready: ${file.name}`;
      $('file-info').hidden = false;
    } catch (err) {
      clearImage();
      showError(err.message);
    }
  });

  // ---- render ----
  function fillList(ul, items) {
    ul.replaceChildren(
      ...items.map((t) => {
        const li = document.createElement('li');
        li.textContent = t;
        return li;
      }),
    );
  }

  function render(r) {
    last = r;
    const color = COLORS[r.verdict] || 'amber';
    const tr = r.language_text;

    card.className = `card ${color}`;
    $('badge').className = `badge ${color}`;
    $('badge').textContent = r.verdict;
    $('badge-tr').hidden = !tr;
    $('badge-tr').textContent = tr ? tr.verdict : '';

    fillList($('reasons'), r.reasons);
    $('reasons-tr').hidden = !tr;
    if (tr) fillList($('reasons-tr'), tr.reasons);

    $('next').textContent = r.next_step;
    $('next-tr').hidden = !tr;
    $('next-tr').textContent = tr ? tr.next_step : '';

    $('copy-note').textContent = '';
    card.hidden = false;
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---- submit ----
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');
    const text = textEl.value.trim();
    if (!text && !imageData) {
      showError('Please paste a message or upload a screenshot.');
      return;
    }

    checkBtn.disabled = true;
    checkBtn.textContent = 'Checking…';
    try {
      const body = { language: lang() };
      if (text) body.text = text;
      else body.image = imageData;

      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      render(data);
    } catch (err) {
      card.hidden = true;
      showError(err instanceof TypeError ? 'No connection. Please check your data and try again.' : err.message);
    } finally {
      checkBtn.disabled = false;
      checkBtn.textContent = 'Check';
    }
  });

  // ---- share ----
  function shareText(r) {
    const lines = [`👻 Scam Spirit says: ${r.verdict}`];
    r.reasons.forEach((x) => lines.push(`• ${x}`));
    lines.push(`What to do: ${r.next_step}`);
    if (r.language_text) {
      lines.push('', `${r.language_text.verdict}`, `${r.language_text.next_step}`);
    }
    lines.push('', 'Check a message yourself: ' + location.origin);
    return lines.join('\n');
  }

  async function copyText(s) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(s);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = s;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) throw new Error('copy failed');
  }

  $('copy').addEventListener('click', async () => {
    if (!last) return;
    try {
      await copyText(shareText(last));
      $('copy-note').textContent = 'Copied. Paste it in WhatsApp to warn your family.';
    } catch {
      $('copy-note').textContent = 'Could not copy. Please select the text and copy it.';
    }
  });
})();
