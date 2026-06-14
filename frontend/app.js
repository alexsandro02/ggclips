const analyzeForm = document.getElementById("analyze-form");
const clipForm = document.getElementById("clip-form");
const analysisCard = document.getElementById("analysis-card");
const clipCard = document.getElementById("clip-card");
const downloadCard = document.getElementById("download-card");
const analysisStatus = document.getElementById("analysis-status");
const analysisMessage = document.getElementById("analysis-message");
const analysisProgress = document.getElementById("analysis-progress");
const analyzeButton = analyzeForm.querySelector("button");
const clipButton = clipForm.querySelector("button");
const analysisResult = document.getElementById("analysis-result");
const videoTitle = document.getElementById("video-title");
const videoDuration = document.getElementById("video-duration");
const videoPlatform = document.getElementById("video-platform");
const momentsContainer = document.getElementById("moments-container");
const momentsList = document.getElementById("moments-list");
const clipUrl = document.getElementById("clip-url");
const startTime = document.getElementById("start-time");
const endTime = document.getElementById("end-time");
const downloadLink = document.getElementById("download-link");
const logOutput = document.getElementById("log-output");
const clipsGallery = document.getElementById("clips-gallery");
const captionText = document.getElementById("caption-text");
const captionStyle = document.getElementById("caption-style");
const captionPosition = document.getElementById("caption-position");
const captionColor = document.getElementById("caption-color");
const captionSize = document.getElementById("caption-size");
const aspectRatio = document.getElementById("aspect-ratio");
const outputQuality = document.getElementById("output-quality");

let currentJobId = null;
let currentVideoUrl = "";
let polling = false;

const log = (message) => {
  const timestamp = new Date().toLocaleTimeString("pt-BR", { hour12: false });
  logOutput.textContent += `[${timestamp}] ${message}\n`;
  logOutput.scrollTop = logOutput.scrollHeight;
};

const showAnalysisState = (status, progress, message) => {
  analysisCard.hidden = false;
  analysisStatus.textContent = status;
  analysisProgress.style.width = `${progress}%`;
  analysisMessage.textContent = message;
};

const renderMoments = (moments) => {
  momentsContainer.innerHTML = "";
  if (!moments || moments.length === 0) {
    momentsList.hidden = true;
    return;
  }

  momentsList.hidden = false;
  moments.forEach((moment) => {
    const item = document.createElement("div");
    item.className = "moment-item";

    const info = document.createElement("div");
    info.className = "moment-info";
    info.innerHTML = `
      <strong>${moment.label || "Momento detectado"}</strong>
      <span>${moment.start} → ${moment.end}</span>
      <span>Tag: ${moment.tag_label || moment.tag || "-"}</span>
    `;

    const actions = document.createElement("div");
    actions.className = "moment-actions";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Usar no clipe";
    button.addEventListener("click", () => {
      startTime.value = moment.start;
      endTime.value = moment.end;
      clipUrl.value = currentVideoUrl;
      clipCard.hidden = false;
      log(`Momento ${moment.start} → ${moment.end} aplicado ao clipe`);
    });
    actions.appendChild(button);

    item.appendChild(info);
    item.appendChild(actions);
    momentsContainer.appendChild(item);
  });
};

const updateAnalysisResult = (videoInfo, moments) => {
  analysisResult.hidden = false;
  const API_BASE = '/api';

  function $(id) { return document.getElementById(id); }

  document.getElementById('analyze-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = $('video-url').value.trim();
    const max = Math.min(Math.max(parseInt($('max-moments').value, 10) || 5, 1), 10);
    if (!url) return log('URL inválida');
    showAnalysisCard();
    try {
      const res = await fetch(`${API_BASE}/video/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, max_moments: max }),
      });
      if (!res.ok) throw new Error('Falha ao iniciar análise');
      const data = await res.json();
      log('Análise iniciada: ' + data.job_id);
      pollStatus(data.job_id);
    } catch (err) {
      log(err.message);
    }
  });

  async function pollStatus(jobId) {
    try {
      const res = await fetch(`${API_BASE}/video/status/${jobId}`);
      const data = await res.json();
      $('analysis-status').textContent = data.status;
      $('analysis-progress').style.width = (data.progress || 0) + '%';
      $('analysis-message').textContent = data.message || '';
      if (data.status === 'done') {
        renderResult(data.result || {});
      } else if (data.status === 'error') {
        log('Erro: ' + (data.message || 'unknown'));
      } else {
        setTimeout(() => pollStatus(jobId), 1200);
      }
    } catch (err) {
      log('Erro ao consultar status: ' + err.message);
    }
  }

  function renderResult(result) {
    $('analysis-result').hidden = false;
    $('video-title').textContent = result.title || '-';
    $('video-duration').textContent = result.duration || '-';
    $('video-platform').textContent = result.platform || '-';
    const moments = result.moments || [];
    const container = $('moments-container');
    container.innerHTML = '';
    moments.forEach((m) => {
      const el = document.createElement('div');
      el.className = 'moment';
      el.innerHTML = `<strong>${m.label || 'Momento'}</strong><p>${m.start} — ${m.end}</p><button data-start="${m.start}" data-end="${m.end}">Usar</button>`;
      container.appendChild(el);
      el.querySelector('button').addEventListener('click', () => openClipEditor(m.start, m.end));
    });
    $('moments-list').hidden = false;
    $('clip-card').hidden = false;
  }

  function openClipEditor(start, end) {
    $('clip-url').value = $('video-url').value;
    $('start-time').value = start;
    $('end-time').value = end;
    window.location.hash = '#clip-card';
  }

  document.getElementById('clip-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      video_url: $('clip-url').value.trim(),
      start_time: $('start-time').value.trim(),
      end_time: $('end-time').value.trim(),
      aspect_ratio: $('aspect-ratio').value,
      caption: {
        text: $('caption-text').value || '',
        style: $('caption-style').value,
        position: $('caption-position').value,
        color: $('caption-color').value,
        font_size: parseInt($('caption-size').value, 10) || 42,
      },
      output_quality: $('output-quality').value,
    };
    try {
      const res = await fetch(`${API_BASE}/clip/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        log('Erro ao criar clipe: ' + (err.detail || res.statusText));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = $('download-link');
      link.href = url;
      link.download = 'clipador.mp4';
      $('download-card').hidden = false;
      log('Clipe pronto para download');
    } catch (err) {
      log('Erro ao criar clipe: ' + err.message);
    }
  });

  function renderClips(clips) {
    const gallery = $('clips-gallery');
    gallery.innerHTML = '';
    if (!clips || clips.length === 0) {
      gallery.innerHTML = '<div class="clip-card placeholder">Nenhum clipe ainda — inicie a análise.</div>';
      return;
    }
    clips.forEach((c) => {
      const card = document.createElement('div');
      card.className = 'clip-card';
      card.innerHTML = `<img src="${c.thumb || '/static/placeholder.png'}" alt="thumb" /><div class="clip-meta"><strong>${c.title}</strong><small>${c.start} — ${c.end}</small></div>`;
      card.addEventListener('click', () => openClipEditor(c.url, c.start, c.end));
      gallery.appendChild(card);
    });
  }

  function log(text) {
    const out = $('log-output');
    const p = document.createElement('div');
    p.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
    out.prepend(p);
  }

  function showAnalysisCard() {
    document.getElementById('analysis-card').hidden = false;
  }
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, max_moments: maxMoments }),
    });

    if (!response.ok) {
      analyzeButton.disabled = false;
      const error = await response.json();
      log(`Erro ao iniciar análise: ${error.detail || response.statusText}`);
      showAnalysisState("error", 0, error.detail || "Falha ao iniciar análise.");
      return;
    }

    const result = await response.json();
    currentJobId = result.job_id;
    log(`Job iniciado: ${currentJobId}`);
    showAnalysisState("pending", 5, "Análise em andamento...");
    pollStatus(currentJobId);
  } catch (error) {
    analyzeButton.disabled = false;
    showAnalysisState("error", 0, "Falha na requisição.");
    log(`Falha de rede: ${error.message}`);
  }
});

clipForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    video_url: clipUrl.value.trim(),
    start_time: startTime.value.trim(),
    end_time: endTime.value.trim(),
    aspect_ratio: aspectRatio.value,
    caption: captionText.value.trim()
      ? {
          text: captionText.value.trim(),
          style: captionStyle.value,
          position: captionPosition.value,
          color: captionColor.value,
          font_size: Number(captionSize.value) || 42,
        }
      : null,
    output_quality: outputQuality.value,
  };

  if (!payload.video_url || !payload.start_time || !payload.end_time) {
    log("Preencha URL, início e fim do clipe.");
    return;
  }

  const startParts = payload.start_time.split(":").map(Number);
  const endParts = payload.end_time.split(":").map(Number);
  if (endParts.length === startParts.length) {
    const startSeconds = startParts.reduce((acc, val) => acc * 60 + val, 0);
    const endSeconds = endParts.reduce((acc, val) => acc * 60 + val, 0);
    if (endSeconds <= startSeconds) {
      log("O tempo de fim deve ser maior que o tempo de início.");
      return;
    }
  }

  clipButton.disabled = true;
  log(`Gerando clipe de ${payload.start_time} até ${payload.end_time}`);
  try {
    const response = await fetch("/api/clip/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      clipButton.disabled = false;
      const error = await response.json();
      log(`Erro ao criar clipe: ${error.detail || response.statusText}`);
      return;
    }

    const blob = await response.blob();
    const fileUrl = URL.createObjectURL(blob);
    downloadLink.href = fileUrl;
    downloadLink.download = `clipador-${Date.now()}.mp4`;
    downloadLink.textContent = "Clique aqui para baixar o clipe";
    downloadCard.hidden = false;
    clipButton.disabled = false;
    log("Clipe gerado com sucesso. Faça o download abaixo.");
  } catch (error) {
    clipButton.disabled = false;
    log(`Falha ao criar clipe: ${error.message}`);
  }
});
