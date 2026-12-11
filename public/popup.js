const videoSelect = document.querySelector("#video-select");
const refreshButton = document.querySelector("#refresh-button");
const speedRange = document.querySelector("#speed-range");
const speedOutput = document.querySelector("#speed-output");
const applyButton = document.querySelector("#apply-button");
const status = document.querySelector("#status");

let activeTabId;

function setStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}

async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (typeof tab?.id !== "number") {
    throw new Error("現在のタブを取得できませんでした。");
  }
  return tab.id;
}

async function sendToPage(message) {
  if (typeof activeTabId !== "number") {
    throw new Error("操作するタブが見つかりません。");
  }

  await chrome.scripting.executeScript({
    target: { tabId: activeTabId },
    files: ["content.js"]
  });

  const response = await chrome.tabs.sendMessage(activeTabId, message);
  if (!response?.ok) {
    throw new Error(response?.error || "ページとの通信に失敗しました。");
  }
  return response;
}

function setControlsForSelection(selected) {
  speedRange.disabled = !selected;
  applyButton.disabled = !selected;
}

async function loadVideos() {
  videoSelect.disabled = true;
  setControlsForSelection(false);
  videoSelect.replaceChildren(new Option("動画を確認しています…", ""));
  setStatus("ページ内の動画を確認しています…");

  try {
    activeTabId = await getActiveTabId();
    const response = await sendToPage({ type: "list-videos" });
    videoSelect.replaceChildren();

    if (response.videos.length === 0) {
      videoSelect.add(new Option("動画が見つかりません", ""));
      setStatus("このページに動画要素が見つかりませんでした。");
      return;
    }

    videoSelect.add(new Option("動画を選択してください", ""));
    for (const video of response.videos) {
      const option = new Option(video.label, video.id);
      option.dataset.rate = String(video.playbackRate);
      videoSelect.add(option);
    }

    videoSelect.disabled = false;
    setStatus(`${response.videos.length}件の動画が見つかりました。`);
  } catch (error) {
    videoSelect.replaceChildren(new Option("動画を読み込めません", ""));
    setStatus(error.message || "動画を読み込めませんでした。", "error");
  }
}

videoSelect.addEventListener("change", () => {
  const selectedOption = videoSelect.selectedOptions[0];
  const selected = Boolean(videoSelect.value);
  setControlsForSelection(selected);
  if (selected) {
    speedRange.value = selectedOption.dataset.rate || "1";
    speedOutput.value = `${Number(speedRange.value).toFixed(1)}倍`;
    setStatus("速度を設定し、「速度を適用」を押してください。");
  } else {
    setStatus("変更する動画を選択してください。");
  }
});

speedRange.addEventListener("input", () => {
  speedOutput.value = `${Number(speedRange.value).toFixed(1)}倍`;
});

refreshButton.addEventListener("click", loadVideos);

applyButton.addEventListener("click", async () => {
  if (!videoSelect.value) {
    return;
  }

  applyButton.disabled = true;
  setStatus("再生速度を適用しています…");
  try {
    const response = await sendToPage({
      type: "set-playback-rate",
      videoId: videoSelect.value,
      playbackRate: Number(speedRange.value)
    });
    setStatus(`再生速度を${response.playbackRate.toFixed(1)}倍に設定しました。`, "success");
  } catch (error) {
    setStatus(error.message || "再生速度を適用できませんでした。", "error");
  } finally {
    applyButton.disabled = !videoSelect.value;
  }
});

loadVideos();
