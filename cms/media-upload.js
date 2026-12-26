// Keep the SDK's private, pathname-scoped presigned upload protocol. Its first
// progress report is the transition from signing/setup to the transfer.
const formats = Object.freeze({
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "video/mp4": "mp4", "video/webm": "webm",
});
const defaults = { prepare: 30_000, multipartPrepare: 60_000, image: 120_000, video: 600_000, attach: 30_000 };
const stageNames = {
  prepare: "Preparing the secure upload",
  transfer: "Transferring the file",
  attach: "Checking and attaching the file",
};
class UploadFailure extends Error {
  constructor(stage, reason, status) {
    super(reason);
    this.stage = stage;
    this.reason = reason;
    this.status = status;
  }
}

// Race cancellation/deadlines even if the pinned SDK leaves its signing fetch
// unresolved. Pass the same signal to its eventual transfer and ignore stale
// progress or completion; a cancelled attempt must never call attach.
function bounded(initialStage, duration, operation, setActive) {
  const controller = new AbortController();
  let stage = initialStage, timer, rejectStop, stopped = false;
  const stop = reason => {
    if (stopped) return;
    stopped = true;
    rejectStop(new UploadFailure(stage, reason));
    controller.abort();
  };
  const arm = (nextStage, ms) => {
    if (stopped) return false;
    stage = nextStage;
    clearTimeout(timer);
    timer = setTimeout(() => stop("timeout"), ms);
    return true;
  };
  const deadline = new Promise((_, reject) => { rejectStop = reject; });
  arm(initialStage, duration);
  setActive(() => stop("cancelled"));
  const task = Promise.resolve().then(() => operation({
    signal: controller.signal, arm, isStopped: () => stopped,
  })).catch(error => {
    if (error instanceof UploadFailure) throw error;
    throw new UploadFailure(stage, "failed");
  });
  return Promise.race([deadline, task]).finally(() => {
    stopped = true;
    clearTimeout(timer);
    setActive(null);
  });
}
function feedback(error) {
  const stage = stageNames[error.stage] || "Upload";
  if (error.reason === "cancelled") return `${stage} cancelled. Retry safely to check whether the file was saved.`;
  if (error.reason === "timeout") return `${stage} timed out. Retry safely to check whether the file was saved.`;
  if (error.status === 401 || error.status === 403) return "Session or authorization expired. Sign in again and check draft attachments before retrying.";
  if (error.status === 400) return "The attachment was rejected. Refresh the draft and verify file type, size and label before choosing another file.";
  if (error.status === 409) return "The draft cannot accept this attachment or its details conflict. Refresh and check existing attachments.";
  return `${stage} failed. Retry safely to check whether the file was saved.`;
}
export function createMediaUpload({ upload, fetcher, uuid = () => crypto.randomUUID(), limits = {}, onState = () => {} }) {
  const time = { ...defaults, ...limits };
  let attempt = null, busy = false, finished = false, cancelActive = null;
  const state = (message, complete = false) => onState({ busy, pending: Boolean(attempt), message, complete });
  const setActive = cancel => { cancelActive = cancel; };
  async function attach(current, allowMissing = false) {
    state("Checking and attaching the file…");
    return bounded("attach", time.attach, async ({ signal }) => {
      const reply = await fetcher(`${current.base}/attach`, {
        method: "POST", credentials: "same-origin", redirect: "error", signal,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ pathname: current.pathname, label: current.label, transcript: current.transcript }),
      });
      // Only the CMS's explicit missing-blob response permits a re-upload.
      // Unknown failure, auth errors and malformed responses never do.
      const data = await reply.json().catch(() => null);
      if (allowMissing && reply.status === 404 && data?.code === "BLOB_MISSING") return false;
      if (!reply.ok || data?.ok !== true) throw new UploadFailure("attach", "failed", reply.status);
      return true;
    }, setActive);
  }
  async function send(current) {
    let transferring = false;
    state("Preparing the secure upload…");
    await bounded("prepare", current.multipart ? time.multipartPrepare : time.prepare, async ({ signal, arm, isStopped }) => {
      await upload(current.pathname, current.file, {
        access: "private", contentType: current.file.type, multipart: current.multipart,
        handleUploadUrl: `${current.base}/sign-upload`, abortSignal: signal,
        onUploadProgress: progress => {
          if (isStopped()) return;
          if (!transferring) {
            if (!arm("transfer", current.video ? time.video : time.image)) return;
            transferring = true;
          }
          const percent = Math.min(100, Math.max(0, Math.round(Number(progress?.percentage) || 0)));
          state(`Uploading… ${percent}%`);
        },
      });
    }, setActive);
  }
  return {
    async submit(input) {
      if (busy || finished) return;
      const retry = Boolean(attempt);
      if (!attempt) {
        const { file, slug, label, transcript } = input;
        const extension = formats[file?.type];
        const video = file?.type?.startsWith("video/");
        if (!file || !extension || !label || label.length > 500 ||
            file.size < 1 || file.size > (video ? 80 : 10) * 1024 ** 2 ||
            (video && (!transcript || transcript.length > 8000))) {
          state("Choose a supported file within the size limit, add a label, and include a transcript for video.");
          return;
        }
        attempt = { file, video, multipart: file.size > 5 * 1024 ** 2, label, transcript,
          base: `/posts/${slug}`, pathname: `blog/${slug}/${uuid()}.${extension}` };
      }
      const current = attempt;
      busy = true;
      try {
        // A timeout/cancel can lose the acknowledgement after Blob or SQL
        // committed. Recover using the exact same pathname, not a new UUID.
        const attached = retry && await attach(current, true);
        if (!attached) {
          await send(current);
          await attach(current);
        }
        attempt = null;
        finished = true;
        busy = false;
        state("Attached to draft.", true);
      } catch (error) {
        busy = false;
        if (!(error instanceof UploadFailure)) error = new UploadFailure("prepare", "failed");
        state(feedback(error));
      } finally {
        cancelActive = null;
      }
    },
    cancel() { cancelActive?.(); },
  };
}
