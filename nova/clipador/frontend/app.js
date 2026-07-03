const API_BASE = (location && location.protocol === 'file:') ? 'http://localhost:8000/api' : '/api';

const ui = {
  analyzeForm: document.getElementById('analyze-form'),
  clipForm: document.getElementById('clip-form'),
  analysisCard: document.getElementById('analysis-card'),
  clipCard: document.getElementById('clip-card'),
  downloadCard: document.getElementById('download-card'),
  analysisStatus: document.getElementById('analysis-status'),
  analysisMessage: document.getElementById('analysis-message'),
  analysisProgress: document.getElementById('analysis-progress'),
  analyzeButton: document.querySelector('#analyze-form button'),
  clipButton: document.querySelector('#clip-form button'),
  analysisResult: document.getElementById('analysis-result'),
  videoTitle: document.getElementById('video-title'),
  videoDuration: document.getElementById('video-duration'),
  videoPlatform: document.getElementById('video-platform'),
  analysisSummary: document.getElementById('analysis-summary'),
  momentsContainer: document.getElementById('moments-container'),
  momentsList: document.getElementById('moments-list'),
  clipUrl: document.getElementById('clip-url'),
  videoUrl: document.getElementById('video-url'),
  startTime: document.getElementById('start-time'),
  endTime: document.getElementById('end-time'),
  downloadLink: document.getElementById('download-link'),
  logOutput: document.getElementById('log-output'),
  clipsGallery: document.getElementById('clips-gallery'),
  captionText: document.getElementById('caption-text'),
  captionStyle: document.getElementById('caption-style'),
  captionPosition: document.getElementById('caption-position'),
  captionColor: document.getElementById('caption-color'),
  captionSize: document.getElementById('caption-size'),
  aspectRatio: document.getElementById('aspect-ratio'),
  outputQuality: document.getElementById('output-quality'),
};

let currentVideoUrl = '';
let currentVideoThumbnail = '';
let currentJobId = null;

const log = (message) => {
  const timestamp = new Date().toLocaleTimeString('pt-BR', { hour12: false });
  ui.logOutput.textContent += `[${timestamp}] ${message}\n`;
  ui.logOutput.scrollTop = ui.logOutput.scrollHeight;
};

const showAnalysisState = (status, progress, message, isError = false) => {
  ui.analysisCard.hidden = false;
  ui.analysisStatus.textContent = status;
  ui.analysisProgress.style.width = `${progress}%`;
  ui.analysisMessage.textContent = message;
  ui.analysisMessage.classList.toggle('error', isError);
};

const setLoading = (form, loading) => {
  const button = form === 'analyze' ? ui.analyzeButton : ui.clipButton;
  if (!button.dataset.originalText) {
    button.dataset.originalText = button.textContent;
  }
  button.disabled = loading;
  button.classList.toggle('loading', loading);
  button.textContent = loading ? (form === 'analyze' ? 'Analisando...' : 'Gerando...') : button.dataset.originalText;
};

const setInputError = (input, active) => {
  input.classList.toggle('invalid', active);
};

const clearInputErrors = () => {
  [ui.videoUrl, ui.clipUrl, ui.startTime, ui.endTime].forEach((input) => setInputError(input, false));
};

const renderMoments = (moments) => {
  ui.momentsContainer.innerHTML = '';
  if (!moments || moments.length === 0) {
    ui.momentsList.hidden = true;
    return;
  }

  ui.momentsList.hidden = false;
  moments.forEach((moment) => {
    const card = document.createElement('div');
    card.className = 'moment-item';

    const info = document.createElement('div');
    info.className = 'moment-info';
    info.innerHTML = `
      <strong>${moment.label || 'Momento detectado'}</strong>
      <span>${moment.start} → ${moment.end}</span>
      <span>Tag: ${moment.tag_label || moment.tag || '-'}</span>
    `;

    const actions = document.createElement('div');
    actions.className = 'moment-actions';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Usar no clipe';
    button.addEventListener('click', () => {
      applyMomentToClip(moment);
    });
    actions.appendChild(button);

    card.appendChild(info);
    card.appendChild(actions);
    ui.momentsContainer.appendChild(card);
  });
};

const applyMomentToClip = (moment) => {
  ui.clipUrl.value = currentVideoUrl;
  ui.startTime.value = moment.start;
  ui.endTime.value = moment.end;
  ui.clipCard.hidden = false;
  window.location.hash = '#clip-card';
  log(`Momento ${moment.start} → ${moment.end} aplicado ao editor.`);
};

const renderClips = (moments, thumbnail) => {
  ui.clipsGallery.innerHTML = '';
  if (!moments || moments.length === 0) {
    ui.clipsGallery.innerHTML = '<div class="clip-card placeholder">Nenhum clipe sugerido ainda — inicie a análise.</div>';
    return;
  }

  moments.forEach((moment) => {
    const card = document.createElement('div');
    card.className = 'clip-card';
    card.innerHTML = `
      <div class="clip-thumb" style="background-image: url('${thumbnail || ''}')"></div>
      <div class="clip-meta">
        <strong>${moment.label}</strong>
        <small>${moment.start} → ${moment.end}</small>
        <span>${moment.tag_label}</span>
      </div>
    `;
    card.addEventListener('click', () => applyMomentToClip(moment));
    ui.clipsGallery.appendChild(card);
  });
};

const renderResult = (result) => {
  currentVideoThumbnail = result.thumbnail || '';
  ui.analysisResult.hidden = false;
  ui.analysisSummary.hidden = false;
  ui.analysisSummary.textContent = result.moments && result.moments.length
    ? `Foram encontradas ${result.moments.length} sugestões de momentos. Clique em um card para preenchê-lo no editor.`
    : 'Nenhum momento foi encontrado automaticamente. Ajuste o intervalo manualmente e tente novamente.';
  ui.videoTitle.textContent = result.title || '-';
  ui.videoDuration.textContent = result.duration || '-';
  ui.videoPlatform.textContent = result.platform || (result.source_host || '-') ;
  // show clickable source url if present
  if (result.source_url) {
    ui.clipUrl.value = result.source_url;
    const link = document.createElement('a');
    link.href = result.source_url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `Abrir origem (${result.source_host || 'link'})`;
    ui.analysisResult.querySelectorAll('.source-link').forEach(n => n.remove());
    const container = document.createElement('div');
    container.className = 'source-link';
    container.appendChild(link);
    ui.analysisResult.appendChild(container);
  } else {
    ui.clipUrl.value = currentVideoUrl;
  }
  renderMoments(result.moments || []);
  renderClips(result.moments || [], currentVideoThumbnail);
  ui.clipCard.hidden = false;
};

const pollStatus = async (jobId) => {
  try {
    const response = await fetch(`${API_BASE}/video/status/${jobId}`);
    if (!response.ok) {
      const error = await response.json();
      log(`Erro ao consultar status: ${error.detail || response.statusText}`);
      showAnalysisState('error', 0, error.detail || 'Falha ao consultar status');
      return;
    }

    const data = await response.json();
    showAnalysisState(data.status, data.progress || 0, data.message || 'Processando...');

    if (data.status === 'done') {
      currentJobId = null;
      setLoading('analyze', false);
      renderResult(data.result || {});
    } else if (data.status === 'error') {
      currentJobId = null;
      setLoading('analyze', false);
      log(`Erro de análise: ${data.error || data.message || 'Unknown'}`);
    } else {
      setTimeout(() => pollStatus(jobId), 1200);
    }
  } catch (error) {
    ui.analyzeButton.disabled = false;
    log(`Falha ao consultar status: ${error.message}`);
    showAnalysisState('error', 0, 'Erro de rede ao consultar status');
  }
};

const handleAnalyzeSubmit = async (event) => {
  event.preventDefault();
  const url = ui.analyzeForm.querySelector('#video-url').value.trim();
  const maxMoments = Number(ui.analyzeForm.querySelector('#max-moments').value) || 5;

  if (!url) {
      setInputError(ui.videoUrl, true);
      log('Informe a URL do vídeo para análise.');
      showAnalysisState('error', 0, 'Informe uma URL válida.', true);
      setLoading('analyze', false);
      return;
    }
  currentVideoUrl = url;
  clearInputErrors();
  ui.analysisResult.hidden = true;
  ui.analysisSummary.hidden = true;
  ui.momentsList.hidden = true;
  ui.clipCard.hidden = true;
  ui.downloadCard.hidden = true;
  ui.clipsGallery.innerHTML = '<div class="clip-card placeholder">Aguarde enquanto analisamos o vídeo...</div>';
  setLoading('analyze', true);
  showAnalysisState('pending', 5, 'Iniciando análise...');

  try {
    const response = await fetch(`${API_BASE}/video/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, max_moments: Math.min(Math.max(maxMoments, 1), 10) }),
    });

    if (!response.ok) {
      const error = await response.json();
      log(`Erro ao iniciar análise: ${error.detail || response.statusText}`);
      showAnalysisState('error', 0, error.detail || 'Falha ao iniciar análise', true);
      setLoading('analyze', false);
      return;
    }

    const result = await response.json();
    currentJobId = result.job_id;
    log(`Análise iniciada: ${currentJobId}`);
    pollStatus(currentJobId);
  } catch (error) {
    setLoading('analyze', false);
    showAnalysisState('error', 0, 'Falha na requisição de análise', true);
    log(`Falha de rede: ${error.message}`);
  }
};

const parseSeconds = (value) => {
  const parts = value.split(':').map((part) => Number(part));
  if (parts.some(isNaN)) return null;
  let seconds = 0;
  while (parts.length) {
    seconds = seconds * 60 + parts.shift();
  }
  return seconds;
};

const handleClipSubmit = async (event) => {
  event.preventDefault();

  const payload = {
    video_url: ui.clipUrl.value.trim(),
    start_time: ui.startTime.value.trim(),
    end_time: ui.endTime.value.trim(),
    aspect_ratio: ui.aspectRatio.value,
    caption: ui.captionText.value.trim()
      ? {
          text: ui.captionText.value.trim(),
          style: ui.captionStyle.value,
          position: ui.captionPosition.value,
          color: ui.captionColor.value,
          font_size: Number(ui.captionSize.value) || 42,
        }
      : null,
    output_quality: ui.outputQuality.value,
  };

  clearInputErrors();
  let invalid = false;

  if (!payload.video_url) {
    setInputError(ui.clipUrl, true);
    invalid = true;
  }
  if (!payload.start_time) {
    setInputError(ui.startTime, true);
    invalid = true;
  }
  if (!payload.end_time) {
    setInputError(ui.endTime, true);
    invalid = true;
  }

  const startSeconds = parseSeconds(payload.start_time);
  const endSeconds = parseSeconds(payload.end_time);
  if (startSeconds === null || endSeconds === null || endSeconds <= startSeconds) {
    setInputError(ui.startTime, true);
    setInputError(ui.endTime, true);
    log('Use o formato 00:12 ou 01:23:45 e confirme que o fim é maior que o início.');
    showAnalysisState('error', 0, 'Intervalos inválidos. Ajuste o início e o fim do clipe.', true);
    invalid = true;
  }

  if (invalid) {
    return;
  }

  setLoading('clip', true);
  log(`Gerando clipe de ${payload.start_time} até ${payload.end_time}`);

  try {
    const response = await fetch(`${API_BASE}/clip/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json();
      log(`Erro ao criar clipe: ${error.detail || response.statusText}`);
      setLoading('clip', false);
      return;
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    ui.downloadLink.href = url;
    ui.downloadLink.download = `clipador-${Date.now()}.mp4`;
    ui.downloadLink.textContent = 'Clique aqui para baixar o clipe';
    ui.downloadCard.hidden = false;
    log('Clipe gerado com sucesso. Faça o download abaixo.');
  } catch (error) {
    log(`Falha ao criar clipe: ${error.message}`);
    showAnalysisState('error', 0, 'Falha ao criar clipe', true);
  } finally {
    setLoading('clip', false);
  }
};

ui.analyzeForm.addEventListener('submit', handleAnalyzeSubmit);
ui.clipForm.addEventListener('submit', handleClipSubmit);
