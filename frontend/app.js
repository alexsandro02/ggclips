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
  videoTitle.textContent = videoInfo.title || "-";
  videoDuration.textContent = videoInfo.duration ? `${videoInfo.duration} segundos` : "-";
  videoPlatform.textContent = videoInfo.platform || "-";
  renderMoments(moments);
  renderClips(moments);
};

const renderClips = (moments) => {
  const gallery = document.getElementById("clips-gallery");
  if (!gallery) return;
  gallery.innerHTML = "";
  if (!moments || moments.length === 0) {
    gallery.innerHTML = '<div class="clip-card placeholder">Nenhum clipe ainda — inicie a análise.</div>';
    return;
  }

  moments.forEach((moment) => {
    const card = document.createElement("div");
    card.className = "clip-card";

    const thumb = document.createElement("div");
    thumb.className = "thumb";
    card.appendChild(thumb);

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.innerHTML = `
      <strong>${moment.label || "Momento detectado"}</strong>
      <span>${moment.start} → ${moment.end}</span>
      <span>${moment.tag_label || moment.tag || ""}</span>
    `;
    card.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "actions";
    const useBtn = document.createElement("button");
    useBtn.type = "button";
    useBtn.textContent = "Usar";
    useBtn.addEventListener("click", () => {
      startTime.value = moment.start;
      endTime.value = moment.end;
      clipUrl.value = currentVideoUrl;
      clipCard.hidden = false;
      log(`Momento ${moment.start} → ${moment.end} aplicado ao clipe`);
    });
    const previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.textContent = "Editar";
    previewBtn.addEventListener("click", () => {
      clipUrl.value = currentVideoUrl;
      clipCard.hidden = false;
      log(`Abra o editor para o trecho ${moment.start} → ${moment.end}`);
    });
    actions.appendChild(useBtn);
    actions.appendChild(previewBtn);
    card.appendChild(actions);

    gallery.appendChild(card);
  });
};

const pollStatus = async (jobId) => {
  polling = true;
  while (polling) {
    try {
      const response = await fetch(`/api/video/status/${jobId}`);
      const data = await response.json();
      showAnalysisState(data.status, data.progress ?? 0, data.status === "done" ? "Análise concluída." : data.status === "error" ? data.error || "Erro interno" : "Analisando...");

      if (data.status === "done") {
        polling = false;
        analyzeButton.disabled = false;
        clipButton.disabled = false;
        currentVideoUrl = document.getElementById("video-url").value;
        clipUrl.value = currentVideoUrl;
        clipCard.hidden = false;
        updateAnalysisResult(data.result ?? {}, data.result?.moments ?? []);
        log("Análise concluída com sucesso.");
        break;
      }

      if (data.status === "error") {
        polling = false;
        analyzeButton.disabled = false;
        log(`Erro na análise: ${data.error || "Falha desconhecida"}`);
        break;
      }

        await new Promise((resolve) => setTimeout(resolve, 1800));
    } catch (error) {
      polling = false;
      analyzeButton.disabled = false;
      log(`Falha ao obter status: ${error.message}`);
      showAnalysisState("error", 0, "Não foi possível obter status.");
      break;
    }
  }
};

analyzeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = document.getElementById("video-url").value.trim();
  const maxMoments = Number(document.getElementById("max-moments").value) || 5;

  if (!url) {
    log("Informe a URL do vídeo antes de analisar.");
    return;
  }

  analyzeButton.disabled = true;
  clipButton.disabled = true;
  polling = false;
  analysisResult.hidden = true;
  momentsList.hidden = true;
  clipCard.hidden = true;
  downloadCard.hidden = true;
  clipsGallery.innerHTML = '<div class="clip-card placeholder">Nenhum clipe ainda — inicie a análise.</div>';
  showAnalysisState("pending", 0, "Solicitando análise...");
  log(`Iniciando análise para ${url}`);

  try {
    const response = await fetch("/api/video/analyze", {
      method: "POST",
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
