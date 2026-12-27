import { analytics } from "../../analytics/analytics";
import ApiService from "../../network/ApiService";

function viewerId() {
  const key = "oekfb.video.viewer";
  try {
    analytics?.expireConsent();
    if (analytics?.getConsent() !== "granted") {
      localStorage.removeItem(key);
      return undefined;
    }
    const id = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch { return undefined; }
}

export function playback(kind, id, next) {
  return {
    onPlaying({ currentTarget: player }) {
      if (!id || player.dataset.counted === id) return;
      player.dataset.counted = id;
      void new ApiService().post(`webClient/videos/${kind}/${id}/plays`, { viewer_id: viewerId() }).catch(() => {});
      analytics?.track("video_start", { content_type: kind, item_id: id });
    },
    onEnded({ currentTarget: player }) {
      delete player.dataset.counted;
      next?.();
    },
  };
}

export function recordMatchOpen(id) {
  void new ApiService().post(`webClient/match/${encodeURIComponent(id)}/views`, { viewer_id: viewerId() }).catch(() => {});
}
