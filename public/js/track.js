const form = document.getElementById("tracking-form");
const input = document.getElementById("tracking-code");
const feedback = document.getElementById("form-feedback");
const statusCard = document.getElementById("status-card");
const statusBadge = document.getElementById("status-badge");
const statusCode = document.getElementById("status-code");
const statusMessage = document.getElementById("status-message");
const summaryGrid = document.getElementById("summary-grid");
const timelineSection = document.getElementById("timeline");
const timelineList = document.getElementById("timeline-items");
const rawDataSection = document.getElementById("raw-data");
const rawDataContent = document.getElementById("raw-data-content");
const rawDataToggle = document.getElementById("raw-data-toggle");
const timelineTemplate = document.getElementById("timeline-item-template");

const API_URL = "https://zerobot.site/rastrear/";

const formatLabel = (label) =>
  label
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (char) => char.toUpperCase());

const clearUI = () => {
  feedback.textContent = "";
  feedback.classList.remove(
    "tracking-form__feedback--error",
    "tracking-form__feedback--success"
  );
  summaryGrid.innerHTML = "";
  timelineList.innerHTML = "";
  rawDataContent.textContent = "";
  statusBadge.textContent = "Status desconhecido";
  statusBadge.dataset.state = "";
  statusCode.textContent = "";
  statusMessage.textContent = "";
  statusCard.classList.add("hidden");
  timelineSection.classList.add("hidden");
  rawDataSection.classList.add("hidden");
};

const setLoading = (isLoading) => {
  if (isLoading) {
    form.classList.add("is-loading");
    feedback.textContent = "Consultando a API...";
    feedback.classList.add("tracking-form__feedback--success");
  } else {
    form.classList.remove("is-loading");
  }
  form.querySelector("button[type='submit']").disabled = isLoading;
};

const detectStatusState = (text = "") => {
  if (!text) return "";
  const normalized = text.toLowerCase();
  if (/(entregue|delivered|conclu[ií]do)/.test(normalized)) return "delivered";
  if (/(pendente|postado|in transit|transito|andamento)/.test(normalized))
    return "in_transit";
  if (/(erro|nao encontrado|não encontrado|invalid|falha)/.test(normalized))
    return "error";
  return "";
};

const buildSummary = (data) => {
  const entries = Object.entries(data).filter(([_, value]) => {
    const type = typeof value;
    if (value === null) return false;
    if (Array.isArray(value)) return false;
    if (type === "object") return false;
    return Boolean(String(value).trim());
  });

  entries.slice(0, 6).forEach(([key, value]) => {
    const item = document.createElement("div");
    item.className = "summary-grid__item";

    const label = document.createElement("p");
    label.className = "summary-grid__label";
    label.textContent = formatLabel(key);

    const valueEl = document.createElement("p");
    valueEl.className = "summary-grid__value";
    valueEl.textContent = String(value);

    item.append(label, valueEl);
    summaryGrid.appendChild(item);
  });

  if (summaryGrid.childElementCount) {
    statusCard.classList.remove("hidden");
  }
};

const buildTimeline = (data) => {
  const candidates = Object.values(data).filter((value) =>
    Array.isArray(value) && value.every((event) => typeof event === "object")
  );

  if (!candidates.length) return;

  const events = candidates[0];

  events.forEach((event) => {
    const clone = timelineTemplate.content.firstElementChild.cloneNode(true);
    const status = clone.querySelector(".timeline-item__status");
    const date = clone.querySelector(".timeline-item__date");
    const description = clone.querySelector(".timeline-item__description");
    const location = clone.querySelector(".timeline-item__location");

    const statusText =
      event.status || event.descricao || event.title || event.evento || "Atualização";
    const descriptionText =
      event.subStatus || event.detalhe || event.descricao || event.message || "";
    const dateText =
      event.date || event.data || event.created_at || event.horario || "";
    const locationText =
      event.location || event.local || event.origem || event.destino || "";

    status.textContent = statusText;
    description.textContent = descriptionText;
    date.textContent = dateText;
    location.textContent = locationText;

    if (!descriptionText) description.classList.add("hidden");
    if (!locationText) location.classList.add("hidden");

    timelineList.appendChild(clone);
  });

  if (timelineList.childElementCount) {
    timelineSection.classList.remove("hidden");
  }
};

const updateStatusCard = (data) => {
  statusCard.classList.remove("hidden");

  const code = data.code || data.codigo || data.tracking || input.value.trim();
  const statusText =
    data.status ||
    data.message ||
    data.situacao ||
    data.descricao ||
    (Array.isArray(data.result)
      ? data.result[0]?.status
      : Array.isArray(data.eventos)
      ? data.eventos[0]?.status
      : "Status atualizado");

  statusBadge.textContent = statusText || "Status atualizado";
  statusBadge.dataset.state = detectStatusState(statusText);
  statusCode.textContent = code ? `Código: ${code}` : "";

  const messageText =
    data.detail ||
    data.mensagem ||
    data.observacao ||
    data.description ||
    "Aqui está o panorama mais recente do seu pedido.";
  statusMessage.textContent = messageText;
};

const copyRawJson = async () => {
  try {
    await navigator.clipboard.writeText(rawDataContent.textContent);
    rawDataToggle.textContent = "Copiado!";
    setTimeout(() => {
      rawDataToggle.textContent = "Copiar JSON";
    }, 2000);
  } catch (error) {
    rawDataToggle.textContent = "Falha ao copiar";
    setTimeout(() => {
      rawDataToggle.textContent = "Copiar JSON";
    }, 2000);
  }
};

rawDataToggle.addEventListener("click", copyRawJson);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const code = input.value.trim();

  if (!code) {
    feedback.textContent = "Digite um código de rastreio válido.";
    feedback.classList.add("tracking-form__feedback--error");
    return;
  }

  clearUI();
  setLoading(true);

  try {
    const response = await fetch(`${API_URL}${encodeURIComponent(code)}`);

    if (!response.ok) {
      throw new Error("Não foi possível consultar o código informado.");
    }

    const data = await response.json();

    if (!data || Object.keys(data).length === 0) {
      throw new Error("Nenhum dado foi encontrado para este código.");
    }

    feedback.textContent = "Consulta realizada com sucesso.";
    feedback.classList.add("tracking-form__feedback--success");

    updateStatusCard(data);
    buildSummary(data);
    buildTimeline(data);

    rawDataSection.classList.remove("hidden");
    rawDataContent.textContent = JSON.stringify(data, null, 2);
  } catch (error) {
    console.error(error);
    feedback.textContent = error.message;
    feedback.classList.add("tracking-form__feedback--error");
    statusBadge.dataset.state = "error";
    statusBadge.textContent = "Erro na consulta";
    statusMessage.textContent = error.message;
    statusCard.classList.remove("hidden");
  } finally {
    setLoading(false);
  }
});

input.addEventListener("input", () => {
  if (!input.value.trim()) {
    clearUI();
  }
});
