export const PROGRESS_KEY = 'music-theory:progress:v1';
export const freshProgress = () => ({version:1, completed:{}, muted:true, recentStage:null, recentMission:null});
export function normalizeProgress(value, stages) {
  const result = freshProgress();
  if (!value || value.version !== 1) return result;
  result.muted = typeof value.muted === 'boolean' ? value.muted : true;
  for (const stage of stages) {
    const ids = new Set(stage.missions.map(m => m.id));
    const stored = value.completed?.[stage.id];
    if (Array.isArray(stored)) result.completed[stage.id] = [...new Set(stored.filter(id => ids.has(id)))];
  }
  const stage = stages.find(s => s.id === value.recentStage);
  if (stage) { result.recentStage = stage.id; result.recentMission = stage.missions.some(m => m.id === value.recentMission) ? value.recentMission : null; }
  return result;
}
export function readProgress(storage, stages) {
  try { return normalizeProgress(JSON.parse(storage?.getItem(PROGRESS_KEY) || 'null'), stages); } catch { return freshProgress(); }
}
export function saveProgress(storage, progress) {
  try { storage?.setItem(PROGRESS_KEY, JSON.stringify(progress)); return Boolean(storage); } catch { return false; }
}
export function clearProgress(storage) {
  try { storage?.removeItem(PROGRESS_KEY); } catch {}
  return freshProgress();
}
export function coreMissions(stage) {
  const core = stage.missions.filter(m => m.core !== false);
  return core.length ? core : stage.missions;
}
export function stageComplete(progress, stage) {
  return coreMissions(stage).every(mission => (progress.completed[stage.id] || []).includes(mission.id));
}
export function stageUnlocked(progress, stages, index) {
  return index >= 0 && index < stages.length && stages.slice(0,index).every(stage => stageComplete(progress,stage));
}
export function completeMission(progress, stage, mission) {
  const ids = new Set(progress.completed[stage.id] || []);
  ids.add(mission.id);
  progress.completed[stage.id] = [...ids];
  return progress;
}
