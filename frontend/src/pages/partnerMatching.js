const normalize = (value) => String(value || "").trim().toLocaleLowerCase();

const getSharedGoal = (firstGoal = "", secondGoal = "") => {
  const stopWords = new Set(["about", "after", "also", "and", "are", "for", "from", "have", "into", "looking", "that", "the", "their", "this", "with", "work"]);
  const firstWords = String(firstGoal).toLocaleLowerCase().match(/[a-z0-9]{4,}/g) || [];
  const secondWords = new Set(String(secondGoal).toLocaleLowerCase().match(/[a-z0-9]{4,}/g) || []);
  return firstWords.find((word) => !stopWords.has(word) && secondWords.has(word));
};

export const getComplementaryPerspective = (profile = {}, partner = {}) => {
  const sharedGoal = getSharedGoal(profile.goals, partner.goals);
  if (sharedGoal) return `Shared goal: ${sharedGoal}`;

  const ownField = normalize(profile.professionalField);
  const partnerField = String(partner.professionalField || "").trim();
  if (ownField && partnerField && ownField !== normalize(partnerField)) {
    return `Complementary field: ${partnerField}`;
  }

  const ownRole = String(profile.role || "").trim();
  const partnerRole = String(partner.role || "").trim();
  if (ownRole && partnerRole && normalize(ownRole) !== normalize(partnerRole)) {
    return `Different roles: ${ownRole} + ${partnerRole}`;
  }

  if (Number.isFinite(profile.experienceYears) && Number.isFinite(partner.experienceYears)) {
    const difference = Math.abs(profile.experienceYears - partner.experienceYears);
    if (difference >= 3) return "Different experience levels";
    return "Similar experience levels";
  }

  return "Add profile details to compare perspectives";
};
