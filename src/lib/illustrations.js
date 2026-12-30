export const COURSE_COVERS = [
  '/biology_illustration.png',
  '/physics_illustration.png',
  '/design_illustration.png',
  '/poetry_illustration.png',
];

const COVER_RULES = [
  { pattern: /(bio|chem|med|anat|botan|zoolog|neuro|genet)/i, src: '/biology_illustration.png' },
  { pattern: /(phys|math|astron|mechan|engineer|robot|comput|data)/i, src: '/physics_illustration.png' },
  { pattern: /(design|art|arch|ux|ui|graphic|media|studio)/i, src: '/design_illustration.png' },
  { pattern: /(poet|liter|writ|english|histor|philos|language)/i, src: '/poetry_illustration.png' },
];

export const courseCoverFor = (courseName = '', fallbackIndex = 0) => {
  const match = COVER_RULES.find((rule) => rule.pattern.test(courseName));
  if (match) return match.src;
  return COURSE_COVERS[fallbackIndex % COURSE_COVERS.length];
};
