// Runs the face tracker away from the animation. Frames come in, numbers go out, nothing is kept.
import './seal.js';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
let lm = null;
onmessage = async ({ data }) => {
  try {
    if (data.load) {
      const files = await FilesetResolver.forVisionTasks(data.load, true);
      const make = (delegate) => FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: data.load + '/face_landmarker.task', delegate }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
      lm = await make('GPU').catch(() => make('CPU')); postMessage({ ready: true });
    } else if (data.frame) {
      const r = lm.detectForVideo(data.frame, data.t); data.frame.close();
      const p = r.faceLandmarks[0]; if (!p) return postMessage({ face: null });
      postMessage({ face: { p: p.map(q => [q.x * data.w, q.y * data.h]), m: Array.from(r.facialTransformationMatrixes[0]?.data ?? []), b: Object.fromEntries((r.faceBlendshapes[0]?.categories ?? []).filter(c => c.categoryName.startsWith('eye')).map(c => [c.categoryName, c.score])) } });
    }
  } catch (e) { data.frame?.close?.(); postMessage({ error: String(e?.message ?? e) }); }
};
