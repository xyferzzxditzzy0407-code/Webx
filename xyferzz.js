// ==========================================
// NEKOBOX CDN — MAIN JAVASCRIPT
// Developer: Xyferzz
// ==========================================

// SUPABASE CONFIGURATION
const SUPABASE_URL = 'https://usfqvarxbxfnhnkpcnss.supabase.co';

const SUPABASE_ANON_KEY =
  'sb_publishable_yS68uH4IL2cBSFHbO-KwHg_iYVjAqBP';

const BUCKET_NAME = 'media-publik';
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const THEME_STORAGE_KEY = 'nekobox_theme';

// ==========================================
// THEME SWITCHER (HITAM UNGU / PUTIH UNGU)
// ==========================================

function applyTheme(theme) {
  const normalizedTheme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', normalizedTheme);

  const themeIcon = document.getElementById('theme-icon');
  const themeLabel = document.getElementById('theme-label');
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');

  if (normalizedTheme === 'light') {
    if (themeIcon) themeIcon.textContent = '☾';
    if (themeLabel) themeLabel.textContent = 'Hitam Ungu';
    if (metaThemeColor) metaThemeColor.setAttribute('content', '#faf8ff');
  } else {
    if (themeIcon) themeIcon.textContent = '☀';
    if (themeLabel) themeLabel.textContent = 'Putih Ungu';
    if (metaThemeColor) metaThemeColor.setAttribute('content', '#0d0a14');
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalizedTheme);
  } catch (_) {
    // Abaikan jika storage diblokir browser
  }
}

function initThemeToggle() {
  let savedTheme = 'dark';
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'dark';
  } catch (_) {
    savedTheme = 'dark';
  }

  applyTheme(savedTheme);

  const toggleBtn = document.getElementById('theme-toggle');
  if (!toggleBtn) return;

  toggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });
}

initThemeToggle();

// ==========================================
// INITIALIZATION
// ==========================================

if (!window.supabase?.createClient) {
  alert('Supabase gagal dimuat. Periksa koneksi internet.');
  throw new Error('Supabase library not found.');
}

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = (id) => document.getElementById(id);

// ELEMENTS
const dropZone = $('drop-zone');
const fileInput = $('file-input');
const fileInfo = $('file-info');
const fileNameDisplay = $('file-name');
const uploadBtn = $('upload-btn');
const loading = $('loading');
const resultBox = $('result-box');
const previewContainer = $('preview-container');
const directUrlInput = $('direct-url');
const htmlTagInput = $('html-tag');
const resetBtn = $('reset-btn');

// STATE
let selectedFile = null;
let uploading = false;

// ==========================================
// FORMAT FILE SIZE
// ==========================================

function formatMB(bytes) {
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

// ==========================================
// STORAGE STATISTICS — EDGE FUNCTION
// ==========================================

async function refreshStorageStats() {
  const totalFiles = $('total-files');
  const totalStorage = $('total-storage');

  try {
    totalFiles.textContent = '...';
    totalStorage.textContent = '...';

    const { data, error } = await supabaseClient.functions.invoke(
      'quick-action',
      {
        method: 'GET'
      }
    );

    if (error) throw error;

    if (!data || !data.success) {
      throw new Error(data?.error || 'Gagal mengambil statistik.');
    }

    totalFiles.textContent = Number(data.totalFiles).toLocaleString('id-ID');

    totalStorage.textContent =
      Number(data.totalMB).toFixed(2) + ' MB';

  } catch (error) {
    console.error('STATISTICS ERROR:', error);

    totalFiles.textContent = '—';
    totalStorage.textContent = '— MB';
  }
}

// ==========================================
// UNIQUE FILE NAME
// ==========================================

function generateUniqueFileName(file) {
  const extension = file.name.includes('.')
    ? file.name.split('.').pop().toLowerCase()
    : '';

  const uniqueID = crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now() + '-' + Math.random().toString(36).slice(2);

  return extension
    ? `${uniqueID}.${extension}`
    : uniqueID;
}

// ==========================================
// FILE SELECTION
// ==========================================

function handleFileSelection(file) {
  if (!file) return;

  const validType =
    file.type.startsWith('image/') ||
    file.type.startsWith('video/');

  if (!validType) {
    alert('Format file tidak didukung. Pilih foto atau video.');
    fileInput.value = '';
    return;
  }

  if (file.size > MAX_FILE_SIZE) {
    alert('Ukuran file maksimal adalah 50 MB.');
    fileInput.value = '';
    return;
  }

  selectedFile = file;

  fileNameDisplay.textContent =
    `${file.name} · ${formatMB(file.size)}`;

  fileInfo.classList.remove('hidden');
  resultBox.classList.add('hidden');
}

// ==========================================
// FILE PICKER
// ==========================================

dropZone.addEventListener('click', (event) => {
  if (event.target.id !== 'browse-btn') {
    fileInput.click();
  }
});

dropZone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});

$('browse-btn').addEventListener('click', (event) => {
  event.stopPropagation();
  fileInput.click();
});

fileInput.addEventListener('change', (event) => {
  handleFileSelection(event.target.files?.[0]);
});

// ==========================================
// DRAG AND DROP
// ==========================================

dropZone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (event) => {
  event.preventDefault();

  dropZone.classList.remove('dragover');

  handleFileSelection(
    event.dataTransfer.files?.[0]
  );
});

// ==========================================
// UPLOAD FILE
// ==========================================

uploadBtn.addEventListener('click', async () => {
  if (!selectedFile || uploading) return;

  uploading = true;
  const file = selectedFile;

  fileInfo.classList.add('hidden');
  dropZone.classList.add('hidden');
  loading.classList.remove('hidden');
  uploadBtn.disabled = true;

  let fileURL = null;

  try {
    const fileName = generateUniqueFileName(file);

    const { data, error } = await supabaseClient
      .storage
      .from(BUCKET_NAME)
      .upload(fileName, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false
      });

    if (error) throw error;

    const encodedPath = data.path
      .split('/')
      .map(encodeURIComponent)
      .join('/');

    fileURL = `${window.location.origin}/file/${encodedPath}`;

    // Simpan metadata
    await saveFileMetadata(file, data.path, fileURL);

    // Tampilkan hasil upload
    showResult(fileURL, file.type);

    console.log('UPLOAD BERHASIL:', fileURL);

  } catch (error) {
    console.error('UPLOAD ERROR:', error);

    alert('Upload gagal: ' + error.message);

    fileInfo.classList.remove('hidden');
    dropZone.classList.remove('hidden');

    return;

  } finally {
    uploading = false;
    loading.classList.add('hidden');
    uploadBtn.disabled = false;
  }

  // Statistik tidak boleh menggagalkan status upload
  refreshStorageStats().catch(error => {
    console.error('STATISTICS ERROR:', error);
  });
});

// ==========================================
// SHOW UPLOAD RESULT
// ==========================================

function showResult(url, mimeType) {
  try {
    directUrlInput.value = url;

    previewContainer.replaceChildren();

    if (mimeType.startsWith('image/')) {
      htmlTagInput.value =
        `<img src="${url}" alt="NekoBox Media">`;

      const image = document.createElement('img');
      image.src = url;
      image.alt = 'Uploaded image';

      image.onerror = () => {
        console.warn('Image preview gagal dimuat:', url);
      };

      previewContainer.appendChild(image);

    } else {
      htmlTagInput.value =
        `<video src="${url}" controls playsinline></video>`;

      const video = document.createElement('video');
      video.src = url;
      video.controls = true;
      video.playsInline = true;

      video.onerror = () => {
        console.warn('Video preview gagal dimuat:', url);
      };

      previewContainer.appendChild(video);
    }

    resultBox.classList.remove('hidden');

    window.scrollTo({
      top: resultBox.offsetTop - 20,
      behavior: 'smooth'
    });

    console.log('UPLOAD RESULT:', url);

  } catch (error) {
    console.error('SHOW RESULT ERROR:', error);
  }
}

// ==========================================
// COPY BUTTONS
// ==========================================

document.querySelectorAll('.btn-copy').forEach(button => {
  button.addEventListener('click', async () => {
    const input = $(button.dataset.target);

    try {
      await navigator.clipboard.writeText(input.value);

      button.textContent = 'Copied!';

    } catch (error) {
      input.focus();
      input.select();

      document.execCommand('copy');

      button.textContent = 'Copied!';
    }

    setTimeout(() => {
      button.textContent = 'Copy';
    }, 1500);
  });
});

// ==========================================
// RESET UPLOAD
// ==========================================

resetBtn.addEventListener('click', () => {
  selectedFile = null;

  fileInput.value = '';
  directUrlInput.value = '';
  htmlTagInput.value = '';

  previewContainer.replaceChildren();

  fileInfo.classList.add('hidden');
  resultBox.classList.add('hidden');
  dropZone.classList.remove('hidden');

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
});

// ==========================================
// ABOUT & API DIALOG
// ==========================================

const dialog = $('info-dialog');

$('about-btn').addEventListener('click', () => {
  $('dialog-title').textContent = 'About NekoBox';

  $('dialog-content').textContent =
    'NekoBox adalah layanan hosting foto dan video untuk menghasilkan direct link. Dibuat dan dikembangkan oleh Xyferzz.';

  dialog.showModal();
});

$('api-btn').addEventListener('click', () => {
  $('dialog-title').textContent = 'NekoBox API';

  $('dialog-content').textContent =
    'Dokumentasi API NekoBox sedang disiapkan. API publik belum tersedia.';

  dialog.showModal();
});

$('dialog-close').addEventListener('click', () => {
  dialog.close();
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    dialog.close();
  }
});

// ==========================================
// NEKOBOX AUTO EXPIRATION
// ==========================================

async function saveFileMetadata(file, filePath, fileUrl) {
  const { data, error } = await supabaseClient
    .from('nekobox_files')
    .insert({
      file_name: file.name,
      file_path: filePath,
      file_url: fileUrl,
      expiration: 'permanent',
      expires_at: null
    });

  if (error) {
    console.error('METADATA ERROR:', error);
    throw error;
  }

  return data;
}

// ==========================================
// INITIAL LOAD
// ==========================================

refreshStorageStats();

console.log('NekoBox CDN initialized successfully.');
