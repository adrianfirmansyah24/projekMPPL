export function foodProfiles(history, localChildren = []) {
  const profiles = [];
  const names = new Set();
  const newest = [...history].sort((a, b) =>
    new Date(b.created_at ?? 0) - new Date(a.created_at ?? 0) || Number(b.id) - Number(a.id));

  for (const record of newest) {
    const name = record.nama_anak?.trim();
    if (!name || names.has(name.toLowerCase())) continue;
    names.add(name.toLowerCase());
    profiles.push({
      id: `screening-${record.id}`,
      screeningId: record.id,
      name,
      age: record.usia_bulan,
      gender: record.jenis_kelamin,
      report: record.report,
      examinedAt: record.created_at,
      healthNotes: '',
      conditionNotes: '',
    });
  }

  for (const child of Array.isArray(localChildren) ? localChildren : []) {
    if (typeof child?.name !== 'string' || !child.name.trim() || names.has(child.name.trim().toLowerCase())) continue;
    names.add(child.name.trim().toLowerCase());
    const id = String(child.id);
    profiles.push({ ...child, id: id.startsWith('local-') ? id : `local-${id}`, screeningId: null, report: null });
  }
  return profiles;
}
