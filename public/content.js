(() => {
  if (globalThis.__videoSpeedSelectorInstalled) {
    return;
  }
  globalThis.__videoSpeedSelectorInstalled = true;

  let videosById = new Map();

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "list-videos") {
      videosById = new Map();
      const videos = Array.from(document.querySelectorAll("video")).map((video, index) => {
        const id = String(index);
        videosById.set(id, video);
        const width = video.videoWidth || Math.round(video.getBoundingClientRect().width);
        const height = video.videoHeight || Math.round(video.getBoundingClientRect().height);
        const dimensions = width && height ? `${width} × ${height}` : "寸法不明";
        return {
          id,
          label: `動画 ${index + 1}（${dimensions}）`,
          playbackRate: video.playbackRate
        };
      });
      sendResponse({ ok: true, videos });
      return false;
    }

    if (message?.type === "set-playback-rate") {
      const video = videosById.get(message.videoId);
      const rate = message.playbackRate;
      const validRate =
        typeof rate === "number" &&
        Number.isFinite(rate) &&
        rate >= 0.5 &&
        rate <= 3 &&
        Math.abs(rate * 10 - Math.round(rate * 10)) < 1e-8;

      if (!video?.isConnected) {
        sendResponse({ ok: false, error: "対象の動画がページからなくなりました。動画を再読み込みしてください。" });
        return false;
      }
      if (!validRate) {
        sendResponse({ ok: false, error: "再生速度は0.5〜3.0倍の範囲で選択してください。" });
        return false;
      }

      video.playbackRate = rate;
      sendResponse({ ok: true, playbackRate: video.playbackRate });
      return false;
    }

    return false;
  });
})();
